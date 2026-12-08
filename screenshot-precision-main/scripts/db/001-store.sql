create schema if not exists berk;
revoke all on schema berk from public;
set local search_path to berk, public;
create table entries (
 kind text not null, id text not null, doc jsonb not null,
 primary key(kind,id), check(jsonb_typeof(doc)='object')
);
create table stock (
 sku text not null, salon text not null, physical integer not null default 0,
 reserved integer not null default 0, primary key(sku,salon),
 check(physical>=reserved and reserved>=0)
);
create table staff(email text primary key, role text not null check(role in ('owner','content','sales','warehouse','disabled')));
create table measures (
 id integer generated always as identity primary key, created timestamptz not null default now(),
 client jsonb not null, status text not null default 'new', assigned text not null default '',
 appointment timestamptz, openings jsonb not null default '[]', note text not null default ''
);
create table orders (
 id integer generated always as identity primary key, token uuid unique not null, fingerprint text not null,
 created timestamptz not null default now(), status text not null default 'new', assigned text not null default '',
 client jsonb not null, salon text not null, lines jsonb not null, total bigint not null check(total>=0),
 allocations jsonb not null, measure integer unique references measures(id)
);
create table audit (
 id bigint generated always as identity primary key, at timestamptz not null default now(),
 actor text not null, kind text not null, subject text not null, detail jsonb not null
);
create index orders_time on orders(created desc);
create index audit_subject on audit(kind,subject,id);
create table uploads(id uuid primary key, mime text not null, bytes bytea, object_key text, alt jsonb not null,
 check((bytes is null) <> (object_key is null)));
create table rate_limits(key text primary key, hits integer not null, until timestamptz not null);
