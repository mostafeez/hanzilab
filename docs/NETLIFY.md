# Deploying on Netlify
HanziLab uses Next.js 14 (App Router, middleware, server actions, ISR). Netlify supports these through its Next.js runtime, which `netlify.toml` already enables.
1. Push the project to GitHub. In Netlify: Add new site > Import an existing project > pick the repo. Netlify reads `netlify.toml` (build command `npm run build`, Node 20, the Next.js runtime).
2. Site configuration > Environment variables: add what you use from `.env.example`. Required: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL` (your Netlify or custom address). Add the optional keys (Stripe, push, Google, email, service role) as needed. Never prefix secrets with `NEXT_PUBLIC_`.
3. Region: Site configuration > Functions > Region. Choose the one nearest your Supabase project.
4. Deploy. In Supabase set Site URL and redirect URLs to your address (and `/auth/callback`). In Stripe and Google Cloud use your address as described in their guides.
5. Custom domain: Domain management > Add a domain. HTTPS is automatic.
Notes: static public pages are cached on Netlify's CDN; private pages render on demand. Netlify functions have time limits, and card webhooks and page loads are well within them.
Status: this is the standard setup for Next.js on Netlify, but it was NOT deployed or tested from here. If the build fails, send the log.
