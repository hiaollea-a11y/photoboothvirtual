# Evermemory — Virtual Wedding Photobooth SaaS

A mobile-first, multi-tenant foundation for a premium editorial wedding photobooth platform.

## Product decisions implemented in this foundation

- Manual camera capture (one photo at a time; no automatic countdown).
- Camera-only guest submissions (no gallery/file upload UI).
- Template-based branding with a customisation-ready event settings model.
- Private memories: couple dashboard is authenticated; guest routes do not expose a public gallery.
- Guests do not need accounts.

## Stack

- Next.js App Router + TypeScript
- Supabase Auth + PostgreSQL + Row Level Security
- Supabase Storage (private bucket foundation)
- Tailwind-free custom CSS design system
- Vercel-ready

## Getting started

1. Install Node.js 20+.
2. Copy `.env.example` to `.env.local`.
3. Create a Supabase project and fill in the URL and anon key.
4. Run the SQL in `supabase/migrations/0001_initial_schema.sql` in Supabase SQL Editor.
5. Create a **private** storage bucket named `event-photos`.
6. Run `supabase/migrations/0002_auth_onboarding.sql` in SQL Editor to create the auth-user workspace trigger.
6. Run:

   ```bash
   npm install
   npm run dev
   ```

7. Open `http://localhost:3000`.

The UI can be previewed without Supabase credentials. Authentication and database-backed actions require valid Supabase environment variables.

## Routes

- `/` — marketing landing page
- `/login` — couple sign-in
- `/register` — account registration
- `/auth/callback` — email verification callback
- `/dashboard` — couple dashboard shell
- `/dashboard/events` — event list
- `/dashboard/gallery` — private gallery shell
- `/dashboard/settings` — event branding settings
- `/e/[slug]` — guest photobooth entry

## Important implementation notes

This is a foundation, not a production-ready release. Before accepting real wedding uploads:
- complete password recovery and account-management flows;
- implement server-side event lookup and signed upload URLs;
- add camera capture persistence and upload validation;
- add per-organization and per-event RLS tests;
- add rate limiting, abuse protection, consent, retention and deletion workflows;
- add billing entitlements and payment webhook verification;
- configure custom domains and production monitoring.

Never expose `SUPABASE_SERVICE_ROLE_KEY` in client-side code.
