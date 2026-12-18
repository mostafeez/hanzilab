import { NextResponse, type NextRequest } from "next/server";
import { hasValidAuthCookie } from "@/lib/auth/cookie";

const PROTECTED = ["/student", "/control-center", "/lesson"];
const OPEN_DURING_MAINTENANCE = ["/login", "/auth", "/api", "/control-center", "/maintenance", "/forgot-password", "/reset-password", "/_next"];

let maint = { v: false, at: 0 };   // remembered for 30 s so this costs almost nothing
async function inMaintenance(url: string, key: string) {
  if (Date.now() - maint.at < 30_000) return maint.v;
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 1500);
  try { const r = await fetch(`${url}/rest/v1/platform_settings?select=value&key=eq.maintenance_mode`, { headers: { apikey: key, Authorization: `Bearer ${key}` }, signal: ctl.signal }); const j = await r.json(); maint = { v: j?.[0]?.value === true, at: Date.now() }; }
  catch { maint = { v: maint.v, at: Date.now() }; } finally { clearTimeout(t); }
  return maint.v;
}

export async function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if ((path === "/" || path === "/login" || path === "/signup") && hasValidAuthCookie(req.cookies.getAll())) { const n = req.nextUrl.searchParams.get("next"); return NextResponse.redirect(new URL(path === "/login" && n && n.startsWith("/") && !n.startsWith("//") ? n : "/student", req.url)); }   // signed-in people never see the landing or login pages
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();
  if (!OPEN_DURING_MAINTENANCE.some((p) => path.startsWith(p)) && !/\.(?:png|jpg|svg|ico|webp|txt|xml|json)$/.test(path) && (await inMaintenance(url, key)))
    return NextResponse.rewrite(new URL("/maintenance", req.url), { status: 503 });
  if (!PROTECTED.some((p) => path.startsWith(p))) return NextResponse.next();   // public pages stay cacheable: no auth work here
  const { createServerClient } = await import("@supabase/ssr");   // loaded only when a private page needs it
  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(url, key, { cookies: {
    getAll: () => req.cookies.getAll(),
    setAll(list: { name: string; value: string; options?: any }[]) { list.forEach(({ name, value }) => req.cookies.set(name, value)); res = NextResponse.next({ request: req }); list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)); },
  } });
  const { data: { session } } = await supabase.auth.getSession(); // local cookie check, no network. Pages re-verify in requireUser().
  if (!session) { const to = req.nextUrl.clone(); to.pathname = "/login"; to.search = `?next=${encodeURIComponent(path)}`; return NextResponse.redirect(to); }
  return res;
}
export const config = { matcher: ["/((?!_next/|favicon.ico|icon.svg|manifest.webmanifest|robots.txt|sw.js|sitemap.xml|opengraph-image|api/hit).*)"] };
