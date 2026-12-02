-- Historical migration reconstructed from the applied Supabase migration history.
-- Applied version: 20261129191132 (add_transport_trips_record_type).
-- This file documents the already-applied change; do not reapply to the live project.

alter table public.trade_records
  drop constraint if exists trade_records_record_type_check;

alter table public.trade_records
  add constraint trade_records_record_type_check
  check (record_type in (
    'suppliers',
    'buyers',
    'products',
    'orders',
    'shipments',
    'payments',
    'transport_trips'
  ));
