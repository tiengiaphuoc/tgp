-- Run after promotions.sql. Posters share the promotion's existing access rules.
begin;

alter table public.promotions
  add column if not exists image_data text not null default '',
  add column if not exists image_alt text not null default '';

alter table public.promotions drop constraint if exists promotions_body_check;
alter table public.promotions drop constraint if exists promotions_content_check;
alter table public.promotions add constraint promotions_content_check check (
  length(trim(body)) <= 4000
  and (length(trim(body)) >= 10 or (trim(body) = '' and image_data <> ''))
  and (
    (image_data = '' and image_alt = '')
    or (
      length(image_data) <= 1333360
      and image_data ~ '^data:image/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$'
      and length(trim(image_alt)) between 3 and 180
    )
  )
);

commit;
