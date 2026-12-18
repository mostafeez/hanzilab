/** Google sign-in that works without switching on Supabase's Google provider: Google's own OAuth, then a Supabase session for the verified email. */
export const googleOwnConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.SUPABASE_SERVICE_ROLE_KEY);
export const googleAuthUrl = (origin: string, state: string) => `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID!, redirect_uri: `${origin}/auth/google/callback`, response_type: "code", scope: "openid email profile", state, prompt: "select_account" })}`;
export async function exchangeGoogleCode(origin: string, code: string): Promise<string> {
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, signal: AbortSignal.timeout(10000),
    body: new URLSearchParams({ code, client_id: process.env.GOOGLE_CLIENT_ID!, client_secret: process.env.GOOGLE_CLIENT_SECRET!, redirect_uri: `${origin}/auth/google/callback`, grant_type: "authorization_code" }) });
  const j = await r.json(); if (!r.ok || !j.id_token) throw new Error(j?.error_description ?? "Google did not accept the sign-in");
  return j.id_token as string;
}
export type GoogleClaims = { aud?: string; iss?: string; email?: string; email_verified?: string | boolean; exp?: string | number; name?: string; picture?: string };
/** The safety checks on the identity token. Only a verified email addressed to OUR client id is accepted. */
export function checkGoogleClaims(c: GoogleClaims, clientId: string, nowSec = Math.floor(Date.now() / 1000)): { email: string; name?: string; picture?: string } | null {
  if (c.aud !== clientId || !["accounts.google.com", "https://accounts.google.com"].includes(c.iss ?? "")) return null;
  if (!(c.email_verified === true || c.email_verified === "true") || !c.email || !/^[^@\s]+@[^@\s]+$/.test(c.email) || Number(c.exp) <= nowSec) return null;
  return { email: c.email.toLowerCase(), name: c.name, picture: c.picture };
}
export async function verifyGoogleIdToken(idToken: string) {
  const r = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, { signal: AbortSignal.timeout(10000) });   // Google checks the signature and expiry for us
  if (!r.ok) return null; return checkGoogleClaims(await r.json(), process.env.GOOGLE_CLIENT_ID!);
}
