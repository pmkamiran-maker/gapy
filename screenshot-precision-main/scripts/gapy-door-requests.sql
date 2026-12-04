create schema if not exists gapy_request_private;
revoke all on schema gapy_request_private from public, anon, authenticated;
grant usage on schema gapy_request_private to anon;

create table gapy_request_private.ingress (
  id boolean primary key default true check (id),
  key_sha256 text not null check (key_sha256 ~ '^[a-f0-9]{64}$')
);
alter table gapy_request_private.ingress enable row level security;
revoke all on gapy_request_private.ingress from public, anon, authenticated;

create function gapy_request_private.has_ingress_key()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from gapy_request_private.ingress
    where key_sha256 = pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(
      coalesce(nullif(pg_catalog.current_setting('request.headers', true), '')::jsonb ->> 'x-gapy-ingress', ''),
      'UTF8'
    )), 'hex')
  );
$$;
revoke all on function gapy_request_private.has_ingress_key() from public, anon, authenticated;
grant execute on function gapy_request_private.has_ingress_key() to anon;

create table public.gapy_door_requests (
  id uuid primary key,
  position_id text not null check (position_id ~ '^(excel-[1-9][0-9]*|item-[a-f0-9-]{36})$'),
  phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  locale text not null check (locale in ('ru', 'tk', 'en')),
  item jsonb not null check (jsonb_typeof(item) = 'object' and octet_length(item::text) <= 8192),
  status text not null default 'new' check (status in ('new', 'contacted')),
  created_at timestamptz not null default now()
);
create index gapy_door_requests_created_idx on public.gapy_door_requests (created_at desc, id desc);

alter table public.gapy_door_requests enable row level security;
revoke all on public.gapy_door_requests from public, anon, authenticated;
grant insert (id, position_id, phone, locale, item) on public.gapy_door_requests to anon;
grant select, update (status) on public.gapy_door_requests to authenticated;

create policy "Accept requests from the storefront worker"
on public.gapy_door_requests
for insert to anon
with check ((select gapy_request_private.has_ingress_key()));

create policy "Catalog administrators read door requests"
on public.gapy_door_requests
for select to authenticated
using ((select exists (
  select 1 from public.gapy_catalog_admins where user_id = (select auth.uid())
)));

create policy "Catalog administrators process door requests"
on public.gapy_door_requests
for update to authenticated
using ((select exists (
  select 1 from public.gapy_catalog_admins where user_id = (select auth.uid())
)))
with check ((select exists (
  select 1 from public.gapy_catalog_admins where user_id = (select auth.uid())
)));
