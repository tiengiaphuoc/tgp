import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
const {PGlite} = await import(process.env.MOC_PGLITE_PATH || '@electric-sql/pglite');
const db = new PGlite();
const customer = '11111111-1111-4111-8111-111111111111';
const admin = '22222222-2222-4222-8222-222222222222';
const request = '33333333-3333-4333-8333-333333333333';
const codes = ['MOC-100-01','MOC-100-02','MOC-100-03','MOC-100-04','MOC-020-01','MOC-020-02'];
const migration = file => readFile(new URL('../supabase/'+file, import.meta.url), 'utf8');
async function as(user) {
  await db.exec('reset role');
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  await db.exec('set role authenticated');
}
async function result(sql, params = []) {
  return (await db.query(sql, params)).rows[0].result;
}
const eligibility = () => result('select public.microscopy_eligibility() as result');
const redeem = code => result('select public.redeem_product_code($1) as result',[code]);
try {
  await db.exec(`create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
    $$;
    grant usage on schema auth to authenticated;
    grant execute on function auth.uid() to authenticated;`);
  for (const file of ['setup.sql','product-codes.sql','email-verification.sql','microscopy.sql','loyalty.sql','loyalty.sql']) {
    await db.exec(await migration(file));
  }
  await db.query("insert into auth.users values ($1,'a@example.com',now()),($2,'admin@example.com',now())",[customer,admin]);
  await db.query("insert into public.customer_profiles(id,name,email,consented_at) values ($1,'A','a@example.com',now())",[customer]);
  await db.query('insert into public.moc_admins(user_id) values ($1)',[admin]);
  await as(admin);
  await db.query('select public.import_product_codes_bottles($1,null,100)',[codes.slice(0,4)]);
  await db.query('select public.import_product_codes_bottles($1,null,20)',[codes.slice(4)]);
  await db.exec("select public.import_product_codes(array['MOC-OLD-01'],30,null); update public.microscopy_policy set enabled=true;");
  const monthEnd = await result(`select ((date_trunc('month',now() at time zone 'Asia/Ho_Chi_Minh')
     + interval '1 month') at time zone 'Asia/Ho_Chi_Minh')::text as result`);
  await as(customer);
  await assert.rejects(db.query("select public.classify_product_code('MOC-OLD-01',20)"), {code:'42501'});
  await assert.rejects(db.query('select public.moc_points_balance($1)',[customer]), {code:'42501'});
  for (const [index, code] of codes.entries()) {
    const grant = await redeem(code);
    assert.equal(grant.status,'activated');
    assert.equal(grant.points_earned,index < 4 ? 3 : 1);
    assert.equal(Date.parse(grant.valid_until),Date.parse(monthEnd));
  }
  assert.equal((await redeem(codes[0])).status,'already_owned');
  assert.equal((await redeem('MOC-OLD-01')).points_earned,0);
  await db.exec('reset role');
  await db.query("update public.product_redemptions set redeemed_at=now()-interval '1 year' where code=$1",[codes[0]]);
  await as(customer);
  const before = await eligibility();
  assert.deepEqual([before.points,before.points_to_next,before.remaining,before.unclassified_codes],[14,10,1,1]);
  const submit = () => result(
    "select public.submit_microscopy_request($1,'A','0901234567','a@example.com','','',true) as result",
    [request]
  );
  assert.equal((await submit()).status,'submitted');
  assert.equal((await submit()).id,request);
  const after = await eligibility();
  assert.deepEqual([after.points,after.points_to_next,after.remaining],[2,10,0]);
  await db.query('select public.cancel_microscopy_request($1)',[request]);
  assert.equal((await eligibility()).points,14);
  await as(admin);
  await db.exec("select public.classify_product_code('MOC-OLD-01',20); select public.classify_product_code('MOC-OLD-01',20);");
  await as(customer);
  assert.equal((await eligibility()).points,15);
  console.log('LOYALTY_POLICY_PASS: bottle points, month boundary, retry, yearly carryover, reservation/refund and legacy classification.');
} finally {
  await db.close();
}
