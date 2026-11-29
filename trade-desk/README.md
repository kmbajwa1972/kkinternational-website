# K.K. International Trade Desk

This is the independent migration workspace for the existing AppDeploy Trade Desk.

## Current migration target
- Supabase project: `kki-trade-corner`
- Project ref: `tuqdosojggkonenfdojy`
- Region: Singapore (`ap-southeast-1`)
- Frontend: Vite + React + TypeScript
- Planned backend: Supabase Auth, Postgres with Row Level Security, and server-side Edge Functions for privileged operations and Gmail OAuth.

## Migration safety
- The AppDeploy production application remains live and unchanged.
- The corporate website's `main` branch remains unchanged.
- All work is isolated on `trade-desk-migration`.
- Do not switch the production URL or Google OAuth callback until the independent app has passed owner, staff, customer, inquiry, and Gmail tests.

## Source baseline
The original AppDeploy source snapshot (version `1794916522673`) is preserved in `source-original/` for reference. It must not be deployed as-is: it imports AppDeploy-specific SDKs and its backend uses AppDeploy-managed storage and secrets.

## Database foundation
The initial Supabase schema is being established for:
- staff access and owner authorization
- supplier, buyer, product, purchase order, shipment, and payment records
- customer inquiries, including Gmail-originated inquiry references
- encrypted Gmail OAuth refresh-token storage and short-lived OAuth state

All exposed application tables have Row Level Security enabled. Gmail credentials and refresh tokens must remain server-side; never commit secrets or service-role/secret keys.

## Environment
Copy `.env.example` to `.env.local` for local development. Only the Supabase project URL and publishable key belong in browser environment variables. Server secrets belong in Supabase Edge Function secrets or a protected backend host.
