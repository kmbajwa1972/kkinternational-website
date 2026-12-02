-- Historical migration reconstructed from the applied Supabase schema and policies.
-- Applied version: 20261130183208 (add_multiple_transport_owners).
-- This file documents the already-applied change; do not reapply to the live project.

create table if not exists public.owner_access (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  active boolean not null default true,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.owner_access enable row level security;

create or replace function public.is_kki_primary_owner()
returns boolean
language sql
stable
set search_path = ''
as $function$
  select lower(coalesce(auth.jwt() ->> 'email', '')) = 'kmbajwa1972@gmail.com';
$function$;

revoke all on function public.is_kki_primary_owner() from public, anon;
grant execute on function public.is_kki_primary_owner() to authenticated;

create or replace function public.is_kki_owner()
returns boolean
language sql
stable
security definer
set search_path = 'public'
as $function$
  select public.is_kki_primary_owner()
    or exists (
      select 1 from public.owner_access o
      where lower(o.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
        and o.active = true
    );
$function$;

drop policy if exists "owners read owner list" on public.owner_access;
create policy "owners read owner list"
  on public.owner_access for select to authenticated
  using (public.is_kki_owner());

drop policy if exists "primary owner manages additional owners" on public.owner_access;
create policy "primary owner manages additional owners"
  on public.owner_access for all to authenticated
  using (public.is_kki_primary_owner())
  with check (public.is_kki_primary_owner());

grant select, insert, update, delete on public.owner_access to authenticated;
