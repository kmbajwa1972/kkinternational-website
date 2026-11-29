# K.K. International Trade Desk

Independent migration workspace for the existing AppDeploy Trade Desk.

## Target infrastructure
- Supabase project: `kki-trade-corner`
- Project ref: `tuqdosojggkonenfdojy`
- Region: Singapore (`ap-southeast-1`)
- Frontend: Vite + React + TypeScript
- Authentication: Supabase email magic link (passwordless)
- Database: Supabase Postgres with Row Level Security
- Backend: Supabase Edge Function `trade-desk-api`

## Migration safety
- AppDeploy production application remains live and unchanged.
- Corporate website `main` branch remains unchanged.
- All work is isolated on `trade-desk-migration`.
- Do not switch production URLs or Google OAuth callbacks until the independent app passes owner, staff, customer, inquiry, and Gmail tests.

## Source baseline
The original AppDeploy source snapshot (version `1794916522673`) is preserved in `source-original/`. It is reference material only; it imports AppDeploy-specific packages and must not be deployed as-is.

## Implemented so far
- Initial Postgres schema for staff access, trade records, customer inquiries, and Gmail OAuth token/state storage.
- Row Level Security enabled for every application table.
- Security advisor reviewed; current security lint result is clean.
- Supabase JS browser client and passwordless email sign-in helper.
- Independent Edge Function `trade-desk-api` deployed with JWT verification enabled.
- Edge Function currently supports session role lookup, supplier/buyer/product/order/shipment/payment records, staff access administration, and customer inquiry create/list/update/delete.
- Existing React UI copied into the independent app folder and wired to the Supabase auth/API adapters.

## Not yet migrated
- Gmail API inbox, message actions, send/reply, and convert-to-inquiry routes are implemented in the Edge Function.
- Gmail OAuth is implemented but needs the Google OAuth client ID, client secret, and a 32-byte base64 encryption key to be added as Supabase Edge Function secrets before connection can be tested.
- Register this exact authorized redirect URI in Google Cloud OAuth settings: `https://tuqdosojggkonenfdojy.supabase.co/functions/v1/trade-desk-api?callback=google`.
- Add these server-only Edge Function secrets in Supabase: `GOOGLE_OAUTH_CLIENT_ID`, `GOOGLE_OAUTH_CLIENT_SECRET`, `EMAIL_TOKEN_ENCRYPTION_KEY`. Never put them in `.env.local`, GitHub, or browser code.
- Gmail callback is handled by the Edge Function without a browser session; API routes independently verify the Supabase access token.
- AI inquiry triage and quotation drafting.
- Full end-to-end sign-in testing, because the final app URL and Supabase Auth redirect allow-list still need to be set.
- Production deployment and domain cutover.

## Environment
Copy `.env.example` to `.env.local`.
Only the Supabase project URL and publishable key belong in browser environment variables. Never expose a service-role or secret key in the frontend. Google OAuth credentials, Gmail refresh-token encryption keys, and other backend secrets must remain server-side.

## Required production checks
1. Set the final app URL in Supabase Auth URL configuration and allow-list the local test URL.
2. Test owner and staff email-link sign-in and role enforcement.
3. Test customer inquiry creation and privacy boundaries.
4. Complete Gmail OAuth and AI backend migration.
5. Run a full feature checklist before changing any live links.
