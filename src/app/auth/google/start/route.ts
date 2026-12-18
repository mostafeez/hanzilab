import { NextResponse, type NextRequest } from "next/server";
import { googleAuthUrl, googleOwnConfigured } from "@/lib/google-oauth";
import { requestOrigin } from "@/lib/origin";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const origin = requestOrigin(req.headers);
  if (!googleOwnConfigured()) return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent("Google sign-in is not set up yet.")}`, origin));
  const n = req.nextUrl.searchParams.get("next") ?? "/student", next = n.startsWith("/") && !n.startsWith("//") ? n : "/student", state = crypto.randomUUID();
  const res = NextResponse.redirect(googleAuthUrl(origin, state));
  res.cookies.set("hl-gstate", `${state}|${next}`, { httpOnly: true, secure: origin.startsWith("https"), sameSite: "lax", path: "/auth/google", maxAge: 600 });
  return res;
}
