create table if not exists public.supplier_rfq_links (
  id uuid primary key default gen_random_uuid(),
  rfq_record_id uuid not null references public.trade_records(id) on delete cascade,
  supplier_id text not null,
  supplier_name text not null,
  supplier_email text not null,
  token_hash text not null unique,
  expires_at timestamptz not null,
  submitted_at timestamptz,
  revoked_at timestamptz,
  quote jsonb,
  created_at timestamptz not null default now(),
  unique (rfq_record_id, supplier_id)
);
alter table public.supplier_rfq_links enable row level security;
revoke all on public.supplier_rfq_links from anon, authenticated;
grant all on public.supplier_rfq_links to service_role;
create index if not exists supplier_rfq_links_rfq_idx on public.supplier_rfq_links(rfq_record_id);
