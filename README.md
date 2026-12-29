# Evermemory — Virtual Wedding Photobooth

Evermemory is a mobile-first virtual wedding photobooth platform built with Next.js 15, TypeScript and Supabase.

## Included workflows

- Public homepage with Bronze (Rp250.000), Silver (Rp350.000), Gold (Rp450.000), selectable add-ons and WhatsApp manual ordering.
- Orders are stored server-side. Payment is manually verified by an administrator; there is no payment gateway or payment webhook.
- Admin activation creates one active event for the customer's workspace. A workspace may keep multiple historical events, but only one unfinished event at a time.
- Guest page `/e/[slug]` loads the public event details from Supabase. The Alya & Bima slug remains a non-persistent demo.
- Guest photo upload stores image files in the private `event-photos` bucket and records metadata in `photo_assets`.
- Silver and Gold events can record and upload voice messages (up to 60 seconds) to the same private bucket; Bronze is photo-only.
- Dashboard pages read the signed-in user's workspace, current event, event list, photo counts, voice counts, settings and private gallery.
- Gallery media URLs are signed for one hour and are not public bucket URLs.
- Event QR codes point to the real guest URL. The current implementation renders QR images using the QR Server image endpoint; the event URL is the QR payload.

## Required environment variables

Set these in `.env.local` and in Vercel (Production and Preview as needed):

- `NEXT_PUBLIC_APP_URL` — deployed base URL, e.g. `https://photoboothvirtual-phi.vercel.app`
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only; never add the `NEXT_PUBLIC_` prefix and never expose it in browser code.
- `NEXT_PUBLIC_WHATSAPP_NUMBER=6285156135259`
- `ADMIN_EMAILS` — comma-separated allowlist of admin login email addresses.
- `UPLOAD_RATE_LIMIT_SALT` — long random secret used to hash IP addresses for guest upload throttling.

## Database setup

1. Confirm `0001_initial_schema.sql` and `0002_auth_onboarding.sql` have been applied. Do not rerun `0001` if it was partially or fully applied.
2. Confirm the `on_auth_user_created` trigger exists and creates one `organizations` row and owner `memberships` row per new user.
3. Confirm `0003_packages_addons_manual_orders.sql` has been applied. It creates package/add-on catalogue tables, manual WhatsApp orders and the one-unfinished-event constraint.
4. Review and apply `0004_media_gallery_and_event_settings.sql`. It creates the private Storage bucket, upload throttling table, member-only Storage read policy, and updates the manual event activation function to publish events as active.
5. Ensure the Storage bucket `event-photos` is private. The migration creates/updates it as private.
6. Add `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_EMAILS`, `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, and `UPLOAD_RATE_LIMIT_SALT` in Vercel. The service-role key must remain server-side.

## Media and privacy

- Guest uploads are mediated by server routes; no anonymous Storage write policy is granted.
- Guest uploads require a name and explicit consent, an active event, allowed MIME type and file-size limits.
- Upload attempts are throttled per event and hashed IP over a rolling 10-minute window.
- Only authenticated workspace members can create signed media URLs from the private bucket.
- Guest pages do not expose gallery queries or signed URLs.

## Routes

- `/` — homepage, package selector, add-ons and demo link
- `/login`, `/register` — authentication
- `/dashboard` — live workspace overview
- `/dashboard/events` — real event list and event QR codes
- `/dashboard/gallery` — private photo and voice gallery
- `/dashboard/settings` — persistent event settings
- `/dashboard/admin/orders` — admin order management (requires `ADMIN_EMAILS`)
- `/e/[slug]` — public guest photobooth for active events; `alya-bima` is a non-persistent demo
- `/api/public/events/[slug]/photos` — validated guest photo upload
- `/api/public/events/[slug]/voice` — validated guest voice upload

## Validation status

The source has been syntax-transpiled, but a complete Next.js production build and end-to-end Supabase test could not be run in this environment because npm dependency installation timed out. Before accepting real customer events, run `npm install`, `npm run build`, test Auth onboarding, apply the migrations in order, and test photo/voice upload and gallery access with separate owner and guest accounts. Also review retention, deletion, backup and abuse-prevention policies for production.
