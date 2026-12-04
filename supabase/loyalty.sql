-- Run after product-codes.sql, email-verification.sql and microscopy.sql.
begin;

alter table public.product_codes add column if not exists bottle_ml smallint check (bottle_ml in (20,100));
alter table public.product_redemptions add column if not exists reward_points smallint not null default 0 check (reward_points in (0,1,3));
alter table public.microscopy_requests add column if not exists points_cost integer check (points_cost > 0);

create table if not exists public.moc_rewards (
  reward_key text primary key,
  points_cost integer not null check (points_cost > 0)
);
insert into public.moc_rewards values ('microscopy', 12) on conflict do nothing;
alter table public.moc_rewards enable row level security;
revoke all on public.moc_rewards from public, anon, authenticated;

create or replace function public.moc_bottle_points(ml integer) returns smallint
language sql immutable set search_path = pg_catalog as $moc_bottle_points$
  select (case ml when 20 then 1 when 100 then 3 else 0 end)::smallint;
$moc_bottle_points$;

create or replace function public.moc_snapshot_code_value() returns trigger
language plpgsql security definer set search_path = public, pg_temp as $moc_snapshot_code_value$
begin
  select purchase_value, public.moc_bottle_points(bottle_ml)
    into new.purchase_value, new.reward_points
    from public.product_codes where code = new.code;
  new.reward_eligible := true;
  return new;
end;
$moc_snapshot_code_value$;

create or replace function public.import_product_codes_bottles(codes text[], expires timestamptz, volume_ml integer)
returns jsonb language plpgsql security definer set search_path = public, pg_temp as $import_product_codes_bottles$
declare added integer;
begin
  if not public.is_moc_admin() then raise insufficient_privilege; end if;
  if public.moc_bottle_points(volume_ml) = 0
     or coalesce(cardinality(codes), 0) not between 1 and 200
     or expires <= now()
     or exists (select 1 from unnest(codes) as c where c is null or upper(btrim(c)) !~ '^[A-Z0-9-]{8,64}$')
  then raise exception 'Invalid batch'; end if;

  insert into public.product_codes(code, gift_days, expires_at, bottle_ml)
  select upper(btrim(c)), 30, expires, volume_ml from unnest(codes) as c
  on conflict do nothing;
  get diagnostics added = row_count;
  return jsonb_build_object('created', added, 'skipped', cardinality(codes) - added);
end;
$import_product_codes_bottles$;
revoke all on function public.import_product_codes_bottles(text[],timestamptz,integer) from public, anon;
grant execute on function public.import_product_codes_bottles(text[],timestamptz,integer) to authenticated;

-- Classify older codes only after staff have verified the actual bottle size.
create or replace function public.classify_product_code(input_code text, volume_ml integer)
returns void language plpgsql security definer set search_path = public, pg_temp as $classify_product_code$
declare
  code_key text := upper(btrim(input_code));
  existing_volume smallint;
begin
  if not public.is_moc_admin() then raise insufficient_privilege; end if;
  if public.moc_bottle_points(volume_ml) = 0 then raise exception 'Invalid bottle size'; end if;

  select bottle_ml into existing_volume from public.product_codes where code = code_key for update;
  if not found then raise exception 'Code not found'; end if;
  if existing_volume is not null and existing_volume <> volume_ml then
    raise exception 'Bottle size already classified';
  end if;
  update public.product_codes set bottle_ml = volume_ml where code = code_key;
  update public.product_redemptions set reward_points = public.moc_bottle_points(volume_ml)
    where code = code_key and reward_points = 0;
end;
$classify_product_code$;
revoke all on function public.classify_product_code(text,integer) from public, anon;
grant execute on function public.classify_product_code(text,integer) to authenticated;

-- Signed balance preserves any deficit if an earned credit is later revoked.
create or replace function public.moc_points_balance(customer uuid) returns bigint
language sql stable security definer set search_path = public, pg_temp as $moc_points_balance$
  select
    coalesce((select sum(reward_points) from public.product_redemptions
              where user_id = customer and reward_eligible), 0)
    - coalesce((select sum(points_cost) from public.microscopy_requests
                where user_id = customer and status not in ('cancelled','rejected')), 0);
$moc_points_balance$;
revoke all on function public.moc_points_balance(uuid) from public, anon, authenticated;

create or replace function public._moc_redeem_product_code(input_code text) returns jsonb
language plpgsql security definer set search_path=public,pg_temp as $_moc_redeem_product_code$
declare uid uuid:=auth.uid(); p public.product_codes; r public.product_redemptions; attempts_row public.product_code_attempts; until_date timestamptz;
begin
 if uid is null then raise insufficient_privilege; end if;
 -- One lock per customer plus a row lock per code prevents duplicate or concurrent grants.
 perform pg_advisory_xact_lock(hashtext(uid::text));
 if not exists(select 1 from public.customer_profiles where id=uid) then return jsonb_build_object('status','profile_required'); end if;
 insert into public.product_code_attempts values(uid,now(),0) on conflict do nothing;
 select * into attempts_row from public.product_code_attempts where user_id=uid for update;
 if attempts_row.window_start<=now()-interval '15 minutes' then update public.product_code_attempts set window_start=now(),attempts=0 where user_id=uid; attempts_row.attempts:=0; end if;
 if attempts_row.attempts>=8 then return jsonb_build_object('status','rate_limited'); end if;
 update public.product_code_attempts set attempts=attempts+1 where user_id=uid;
 select * into p from public.product_codes where code=upper(btrim(input_code)) for update;
 if not found then return jsonb_build_object('status','invalid'); end if;
 select * into r from public.product_redemptions where code=p.code;
 if found then
  if r.user_id=uid then select valid_until into until_date from public.product_entitlements where user_id=uid; return jsonb_build_object('status','already_owned','valid_until',until_date); end if;
  return jsonb_build_object('status','used');
 end if;
 if not p.enabled then return jsonb_build_object('status','disabled'); end if;
 if p.expires_at<=now() then return jsonb_build_object('status','expired'); end if;
 select valid_until into until_date from public.product_entitlements where user_id=uid;
 until_date:=greatest(until_date, (date_trunc('month', now() at time zone 'Asia/Ho_Chi_Minh')
   + interval '1 month') at time zone 'Asia/Ho_Chi_Minh');
 insert into public.product_entitlements values(uid,until_date) on conflict(user_id) do update set valid_until=excluded.valid_until;
 insert into public.product_redemptions(code,user_id,granted_until) values(p.code,uid,until_date);
 return jsonb_build_object('status','activated','valid_until',until_date,'points_earned',public.moc_bottle_points(p.bottle_ml));
end;
$_moc_redeem_product_code$;
revoke all on function public._moc_redeem_product_code(text) from public, anon, authenticated;

create or replace function public.microscopy_eligibility() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $microscopy_eligibility$
declare
  customer uuid := auth.uid();
  balance bigint;
  cost integer;
  enabled boolean;
  active uuid;
  unclassified integer;
begin
  if customer is null then raise insufficient_privilege; end if;
  select p.enabled into enabled from public.microscopy_policy p where p.id = 1;
  select points_cost into strict cost from public.moc_rewards where reward_key = 'microscopy';
  balance := public.moc_points_balance(customer);
  select id into active from public.microscopy_requests
    where user_id = customer and status in ('submitted','approved','sample_received','analysing');
  select count(*) into unclassified from public.product_redemptions
    where user_id = customer and reward_eligible and reward_points = 0;

  return jsonb_build_object(
    'enabled', enabled,
    'points', greatest(0, balance),
    'points_cost', cost,
    'points_to_next', case when balance < 0 then cost - balance else cost - balance % cost end,
    'remaining', greatest(0, balance) / cost,
    'unclassified_codes', unclassified,
    'active_request', active,
    'eligible', enabled and balance >= cost and active is null
  );
end;
$microscopy_eligibility$;

create or replace function public.submit_microscopy_request(request_id uuid,customer_name text,customer_phone text,customer_email text,treatment text,question_text text,consent boolean)returns jsonb language plpgsql security definer set search_path=public,pg_temp as $submit_microscopy_request$
declare e jsonb;previous public.microscopy_requests;begin
 if auth.uid()is null then raise insufficient_privilege;end if;perform pg_advisory_xact_lock(hashtext(auth.uid()::text));
 select *into previous from public.microscopy_requests where id=request_id;
 if found then if previous.user_id<>auth.uid()then raise insufficient_privilege;end if;return jsonb_build_object('id',previous.id,'status',previous.status);end if;
 if consent is distinct from true or not public.moc_email_verified(customer_email)then raise exception 'Consent and verified email required';end if;
 e:=public.microscopy_eligibility();if not(e->>'eligible')::boolean then raise exception 'Not eligible';end if;
 insert into public.microscopy_requests(id,user_id,name,phone,email,hair_treatment,question,period_start,eligible_value,points_cost)values(request_id,auth.uid(),btrim(customer_name),btrim(customer_phone),btrim(customer_email),coalesce(treatment,''),coalesce(question_text,''),now(),(e->>'points')::bigint,(e->>'points_cost')::integer);
 return jsonb_build_object('id',request_id,'status','submitted');end;
$submit_microscopy_request$;

create or replace function public.update_microscopy_request(request_id uuid,next_status text,message text,result_text text)returns void language plpgsql security definer set search_path=public,pg_temp as $update_microscopy_request$
declare previous public.microscopy_requests; legacy_credits bigint; legacy_used integer; legacy_end timestamptz; begin
 if not public.is_moc_admin()then raise insufficient_privilege;end if;select * into previous from public.microscopy_requests where id=request_id;if not found then raise exception 'Request not found';end if;
 perform pg_advisory_xact_lock(hashtext(previous.user_id::text));
 select * into previous from public.microscopy_requests where id=request_id for update;
 if not found then raise exception 'Request not found'; end if;
 if next_status<>previous.status and not((previous.status='submitted'and next_status in('approved','rejected'))or(previous.status='approved'and next_status in('sample_received','rejected'))or(previous.status='sample_received'and next_status='analysing')or(previous.status='analysing'and next_status='completed'))then raise exception 'Invalid transition';end if;
 if next_status = 'approved' then
   if previous.points_cost is null then
     legacy_end := ((previous.period_start at time zone 'Asia/Ho_Chi_Minh')
       + interval '1 year') at time zone 'Asia/Ho_Chi_Minh';
     select coalesce(sum(purchase_value),0) into legacy_credits
       from public.product_redemptions where user_id = previous.user_id and reward_eligible
       and redeemed_at >= previous.period_start and redeemed_at < legacy_end;
     select count(*) into legacy_used from public.microscopy_requests
       where user_id = previous.user_id and points_cost is null
       and period_start = previous.period_start and status not in ('rejected','cancelled');
     if legacy_credits / 1000000 < legacy_used then
       raise exception 'Eligibility changed; reconcile legacy credits';
     end if;
   elsif public.moc_points_balance(previous.user_id) < 0 then
     raise exception 'Eligibility changed; reconcile points';
   end if;
 end if;
 if next_status='approved'and char_length(btrim(coalesce(message,'')))<20 then raise exception 'Shipping instructions required';end if;
 if next_status='completed'and char_length(btrim(coalesce(result_text,'')))<10 then raise exception 'Result required';end if;
 update public.microscopy_requests set status=next_status,staff_message=coalesce(message,''),result_note=coalesce(result_text,''),updated_at=now()where id=request_id;end;
$update_microscopy_request$;

commit;
