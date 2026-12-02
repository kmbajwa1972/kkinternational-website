-- Reconstructed from the applied Supabase migration 20261202184404_allow_import_export_record_types.
-- This migration is already applied to project tuqdosojggkonenfdojy.
-- Keep the database constraint aligned with the Edge Function RECORD_TYPES allowlist.
ALTER TABLE public.trade_records
  DROP CONSTRAINT IF EXISTS trade_records_record_type_check;

ALTER TABLE public.trade_records
  ADD CONSTRAINT trade_records_record_type_check
  CHECK (record_type IN (
    'suppliers',
    'buyers',
    'products',
    'orders',
    'shipments',
    'payments',
    'transport_trips',
    'import_purchases',
    'import_expenses',
    'stock_receipts',
    'local_sales'
  ));
