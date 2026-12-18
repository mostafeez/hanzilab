import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
export const dynamic = "force-dynamic";
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams, code = q.get("code"), next = q.get("next") ?? "/student";
  const safe = next.startsWith("/") && !next.startsWith("//") ? next : "/student";
  const fail = (m: string) => NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(m)}`, req.url));
  if (q.get("error")) return fail(q.get("error_description") ?? "Sign-in was cancelled.");
  if (!code) return NextResponse.redirect(new URL(safe, req.url));
  const { error } = await createClient().auth.exchangeCodeForSession(code);
  return error ? fail("That sign-in link expired. Please try again.") : NextResponse.redirect(new URL(safe, req.url));
}
