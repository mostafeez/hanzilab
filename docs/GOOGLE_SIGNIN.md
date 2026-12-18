# Google sign-in
Two ways. The built-in one is used first when its keys are set.
## Option A: built-in flow (recommended; does not need Supabase's Google switch)
1. Google Cloud Console > APIs and Services > OAuth consent screen: create an External app.
2. Credentials > Create credentials > OAuth client ID > Web application. Authorised redirect URI: `https://yourdomain.com/auth/google/callback` (add `http://localhost:3000/auth/google/callback` for testing).
3. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `SUPABASE_SERVICE_ROLE_KEY` and redeploy.
How it works: Google proves the visitor's verified email to our server; we make sure a HanziLab account exists for it and sign them in. Only a verified email addressed to your client id is accepted.
## Option B: Supabase's Google provider
Supabase > Authentication > Sign In / Providers > Google: switch on and paste the Client ID and Secret. In Google Cloud add `https://<project-ref>.supabase.co/auth/v1/callback`. In Supabase URL Configuration add `https://yourdomain.com/auth/callback`. The error "provider is not enabled" means this switch is off.
Admin > Site settings > Integrations shows which option is ready. New Google users get a student account with their Google name and picture.
