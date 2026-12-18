# Setup (database layer)

1. Create a Supabase project. In the SQL editor run `supabase/migrations/0001_core.sql`, then `0002_payments_support_exams.sql`, then `0003_chapter_counts.sql`.
   Create a **private** Storage bucket named `resources`. In Auth settings set the Site URL and add `<site>/auth/callback` to redirect URLs (needed for email links and password reset).
2. **First admin bootstrap** (run once, as the project owner in the SQL editor; never from the browser):
   ```sql
   insert into public.user_roles(user_id, role)
   select id, 'super_admin' from auth.users where email = 'you@example.com';
   ```
   Register that account normally first. Nobody can grant themselves roles: `user_roles` writes need the `roles.write` permission, held only by super_admin.
3. Account suspension and status changes use the service-role key on the server only. Keep `SUPABASE_SERVICE_ROLE_KEY` out of browser code.
4. Free chapters are controlled by `chapters.access_type`; premium access by rows in `user_entitlements`.
5. Mark a chapter's lesson content as visible only through `can_access_chapter()` (already wired into RLS).

## Tests
- JSON validator: `npm install && npm run test:json`
- Database/RLS: on a local Postgres 16, run `tests/stub_auth.sql` (stands in for Supabase's `auth` schema), both migrations, then `tests/rls.sql` and `tests/rls2.sql` (separate sessions). Every check prints PASS (29 + 22).

## Update for migration 0004 and the new dashboard
- Run `supabase/migrations/0004_dashboard_admin_notes.sql` after 0001-0003. It adds user IDs (HL-000001), profile details, notes and folders, visit analytics, the admin user directory and site statistics.
- Create a **public** Storage bucket named `avatars` (profile pictures). Uploads need `SUPABASE_SERVICE_ROLE_KEY`.
- Themes: cream (default), light blue and dark are chosen in Settings and saved to the profile.
- Database tests: `sh tests/run-db-tests.sh` runs every migration and test on a local Postgres (112 checks).
- Run `0005_speaker_gender.sql` too (speaker icon gender). Google sign-in: enable the Google provider in Supabase Authentication, add your Google OAuth client ID and secret, and keep `<site>/auth/callback` in the redirect URLs. Until then the Google button shows a "not set up" message.
- Optional: run `supabase/seed_coming_soon.sql` to add lessons 3-10 as "Coming soon" cards.

## Update for migration 0006 (premium, proofs, storage)
- Run `0006_premium_proofs_storage.sql`. It creates the `avatars` (public), `resources` and `payment-proofs` (private) storage buckets with their access rules, so profile pictures and payment proofs work without the service key. It also adds three sample plan cards (edit them in Admin > Plans and offers).
- Time zone, the light-blue default theme, the premium on/off switch, payment instructions and SEO text are in Settings (students) and Admin > Site settings.
- Google sign-in: `docs/GOOGLE_SIGNIN.md`. SEO: `docs/SEO.md`. Speed: `docs/PERFORMANCE.md`.

## Update for migration 0007 (payments upgrade, user IDs)
- Run `0007_payment_methods_promos_invoices.sql` after 0001-0006. It renumbers user IDs to start at HL-00301, adds payment methods (7 samples: edit them in Admin > Payment methods), promo codes, invoice numbers and the `payment-assets` storage bucket.
- Google sign-in shows "provider is not enabled" until you switch Google on in Supabase (Authentication > Sign In / Providers) with your Google Client ID and Secret. See `docs/GOOGLE_SIGNIN.md`.
- Status: the database logic, the invoice PDF and the public pages were tested. The logged-in screens were not fully tested in a browser, so test signup, a payment with proof, approval, the invoice and the admin pages on your computer and report any problem.

## Update for migration 0008 (speed and live updates)
- Run `0008_permissions_realtime.sql`. It adds a one-call permission lookup (faster admin pages) and turns on Realtime for the support chat and notifications, so new messages and the sidebar notification dot appear instantly.
- Optional emails: set `RESEND_API_KEY` and `MAIL_FROM` (resend.com). Students then get an email when a payment is submitted, approved or rejected. Leave empty to skip.
- Resource uploads and payment pictures no longer need the service key.
- Google sign-in: in Supabase turn on the Google provider (Authentication > Sign In / Providers > Google) with your Client ID and Secret, and in Google Cloud add `https://<project-ref>.supabase.co/auth/v1/callback` as an authorised redirect URI. The app now builds the redirect from the address the visitor is really on.

## Update for migration 0009 (card payments, push) and new integrations
- Run `0009_online_payments_push.sql`. Then follow `docs/PAYMENTS_STRIPE.md`, `docs/PUSH.md`, `docs/GOOGLE_SIGNIN.md` and, for hosting on Netlify, `docs/NETLIFY.md`. Each integration is optional and switches on when its environment variables are set.
