# K.K. International Trade Desk

Independent Trade Desk application for K.K. International.

## Architecture
- Frontend: Vite, React, and TypeScript
- Hosting: Vercel
- Authentication and database: Supabase
- Backend API: Supabase Edge Function `trade-desk-api`
- Supabase project: `kki-trade-corner` (`tuqdosojggkonenfdojy`, Singapore)

## Portals
The application has three entry points:
- Import/Export Portal — owner and authorized staff
- Transport Portal — owner and authorized staff
- Customer Portal — customers

Portal access is enforced by application authentication and role checks. The portals are not public website pages.

## Local development
1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Set the Supabase project URL and publishable key in the local environment.
4. Start the development server with `npm run dev`.
5. Create a production build with `npm run build`.

Only the Supabase URL and publishable key belong in browser environment variables. Keep service-role keys, OAuth client secrets, encryption keys, and other private credentials in server-side Supabase secrets. Never commit secrets to GitHub.

## Deployment
The frontend is deployed separately on Vercel. The backend runs as the Supabase Edge Function `trade-desk-api`. The corporate website links to the app through its Trade Corner button.

## Maintenance
Keep the three portal access boundaries separate. Test authentication, role permissions, customer inquiry privacy, data entry, and transport trip operations before making production changes.
