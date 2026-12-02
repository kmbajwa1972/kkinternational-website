-- Allow private internal procurement RFQs to use the existing staff-protected trade_records store.
-- Access remains governed by the existing trade_records RLS policies.
ALTER TABLE public.trade_records
  DROP CONSTRAINT IF EXISTS trade_records_record_type_check;

ALTER TABLE public.trade_records
  ADD CONSTRAINT trade_records_record_type_check
  CHECK (record_type = ANY (ARRAY[
    'suppliers'::text,
    'buyers'::text,
    'products'::text,
    'orders'::text,
    'shipments'::text,
    'payments'::text,
    'transport_trips'::text,
    'import_purchases'::text,
    'import_expenses'::text,
    'stock_receipts'::text,
    'local_sales'::text,
    'purchase_rfqs'::text
  ]));
