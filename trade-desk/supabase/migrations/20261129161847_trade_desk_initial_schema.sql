-- K.K. International Trade Desk initial schema
-- Applied to Supabase project tuqdosojggkonenfdojy on 2026-11-29.
-- Historical migration version: 20261129161847 (filename aligned to Supabase history).

create extension if not exists pgcrypto;

create or replace function public.is_kki_owner()
returns boolean language sql stable
set search_path = ''
as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) = 'kmbajwa1972@gmail.com'; $$;

create table if not exists public.staff_access (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create schema if not exists private;
create or replace function private.is_kki_staff()
returns boolean language sql stable security definer
set search_path = public
as $$
  select public.is_kki_owner()
    or exists (select 1 from public.staff_access s
      where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', '')) and s.active = true);
$$;
revoke all on function public.is_kki_owner() from public, anon;
grant execute on function public.is_kki_owner() to authenticated;
revoke all on function private.is_kki_staff() from public, anon;
grant usage on schema private to authenticated;
grant execute on function private.is_kki_staff() to authenticated;

create table if not exists public.trade_records (
  id uuid primary key default gen_random_uuid(),
  record_type text not null check (record_type in ('suppliers','buyers','products','orders','shipments','payments')),
  data jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists trade_records_type_created_idx on public.trade_records(record_type, created_at desc);

create table if not exists public.customer_inquiries (
  id text primary key default gen_random_uuid()::text,
  customer_user_id uuid references auth.users(id) on delete set null,
  customer_email text not null default '',
  customer_name text not null default '',
  company text not null default '',
  product text not null,
  quantity text not null default '',
  destination text not null default '',
  message text not null default '',
  status text not null default 'New',
  quotation text not null default '',
  currency text not null default 'USD',
  response text not null default '',
  source text not null default 'portal',
  source_gmail_message_id text unique,
  source_gmail_thread_id text not null default '',
  email_subject text not null default '',
  email_date text not null default '',
  sender_email text not null default '',
  ai_summary text not null default '',
  ai_priority text not null default '',
  ai_rationale text not null default '',
  ai_next_step text not null default '',
  ai_analyzed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customer_inquiries_customer_idx on public.customer_inquiries(customer_user_id, created_at desc);
create index if not exists customer_inquiries_created_idx on public.customer_inquiries(created_at desc);

create table if not exists public.gmail_oauth_connections (
  id text primary key check (id = 'owner'),
  encrypted_refresh_token text not null,
  iv text not null,
  encryption text not null default 'AES-256-GCM',
  scopes text not null default '',
  connected_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.gmail_oauth_states (
  id text primary key,
  owner_user_id uuid references auth.users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

alter table public.staff_access enable row level security;
alter table public.trade_records enable row level security;
alter table public.customer_inquiries enable row level security;
alter table public.gmail_oauth_connections enable row level security;
alter table public.gmail_oauth_states enable row level security;

drop policy if exists "owner manages staff" on public.staff_access;
create policy "owner manages staff" on public.staff_access for all to authenticated
using (public.is_kki_owner()) with check (public.is_kki_owner());
drop policy if exists "staff can read own access" on public.staff_access;
create policy "staff can read own access" on public.staff_access for select to authenticated
using (lower(email) = lower(coalesce(auth.jwt() ->> 'email','')));
drop policy if exists "staff can access trade records" on public.trade_records;
create policy "staff can access trade records" on public.trade_records for all to authenticated
using (private.is_kki_staff()) with check (private.is_kki_staff());
drop policy if exists "customers create own inquiries" on public.customer_inquiries;
create policy "customers create own inquiries" on public.customer_inquiries for insert to authenticated
with check (customer_user_id = auth.uid() and lower(customer_email) = lower(coalesce(auth.jwt() ->> 'email','')));
drop policy if exists "customers read own or staff read all inquiries" on public.customer_inquiries;
create policy "customers read own or staff read all inquiries" on public.customer_inquiries for select to authenticated
using (customer_user_id = auth.uid() or private.is_kki_staff());
drop policy if exists "staff update inquiries" on public.customer_inquiries;
create policy "staff update inquiries" on public.customer_inquiries for update to authenticated
using (private.is_kki_staff()) with check (private.is_kki_staff());
drop policy if exists "staff delete inquiries" on public.customer_inquiries;
create policy "staff delete inquiries" on public.customer_inquiries for delete to authenticated
using (private.is_kki_staff());
drop policy if exists "owner manages gmail connection" on public.gmail_oauth_connections;
create policy "owner manages gmail connection" on public.gmail_oauth_connections for all to authenticated
using (public.is_kki_owner()) with check (public.is_kki_owner());
drop policy if exists "owner manages gmail oauth states" on public.gmail_oauth_states;
create policy "owner manages gmail oauth states" on public.gmail_oauth_states for all to authenticated
using (public.is_kki_owner()) with check (public.is_kki_owner());

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.staff_access, public.trade_records, public.customer_inquiries, public.gmail_oauth_connections, public.gmail_oauth_states to authenticated;
