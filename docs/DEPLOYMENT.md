# Deployment

## Vercel (recommended first)
1. Push the repo to GitHub (`git init && git add . && git commit -m "init" && git remote add origin <url> && git push -u origin main`).
2. In Vercel: Add New Project, import the repo, framework preset Next.js (auto-detected), build command `next build`.
3. Add environment variables from `.env.example` (URL, anon key, site URL). Never add the service-role key unless a server-only feature needs it.
4. Deploy, then check the deployment logs. Add a custom domain under Project Settings, Domains; HTTPS is automatic.
5. In Supabase Auth settings set the Site URL and redirect URLs to your domain.

## Netlify
Not configured or tested yet. Netlify needs its Next.js runtime; verify middleware and server actions there before relying on it.

## Production checklist
Run the migration, bootstrap the first super_admin (see SETUP.md), register a student, import a chapter as draft, publish it, and confirm a second student cannot see premium content or other students' data.

## Not yet implemented
Rate limiting on login and uploads, MFA enforcement, payments, support chat, mock exams, file storage, GA4.
