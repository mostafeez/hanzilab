import { NextResponse, type NextRequest } from "next/server";
import { exchangeGoogleCode, verifyGoogleIdToken } from "@/lib/google-oauth";
import { adminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/origin";
export const dynamic = "force-dynamic";
/** Finishes Google sign-in: verify the code and the email, make sure a HanziLab account exists, then sign the person in. */
export async function GET(req: NextRequest) {
  const origin = requestOrigin(req.headers), q = req.nextUrl.searchParams;
  const fail = (m: string) => { const r = NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(m)}`, origin)); r.cookies.delete("hl-gstate"); return r; };
  const [state, next] = (req.cookies.get("hl-gstate")?.value ?? "").split("|");
  if (q.get("error")) return fail("Google sign-in was cancelled.");
  if (!state || q.get("state") !== state || !q.get("code")) return fail("The Google sign-in link expired. Please try again.");
  try {
    const g = await verifyGoogleIdToken(await exchangeGoogleCode(origin, q.get("code")!)); if (!g) return fail("Google could not verify your email address.");
    const admin = adminClient();
    await admin.auth.admin.createUser({ email: g.email, email_confirm: true, user_metadata: { full_name: g.name, avatar_url: g.picture } });   // already registered is fine: we just sign them in
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: g.email }); const hashed = link.data?.properties?.hashed_token;
    if (!hashed) return fail("Could not finish signing you in. Please try again.");
    const { error } = await createClient().auth.verifyOtp({ token_hash: hashed, type: "magiclink" });
    if (error) return fail("Could not finish signing you in. Please try again.");
    const res = NextResponse.redirect(new URL(next && next.startsWith("/") && !next.startsWith("//") ? next : "/student", origin)); res.cookies.delete("hl-gstate"); return res;
  } catch { return fail("Google sign-in failed. Please try again."); }
}
