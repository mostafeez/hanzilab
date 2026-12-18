export const dynamic = "force-dynamic";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/guard";
const esc = (v: unknown) => { let s = String(v ?? ""); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };   // also blocks spreadsheet formula injection
export async function GET(req: NextRequest) {
  const { sb } = await requirePermission("users.read"); const q = req.nextUrl.searchParams;
  const { data } = await sb.rpc("admin_list_users", { p_q: q.get("q"), p_status: q.get("status"), p_role: q.get("role"), p_plan: q.get("plan"), p_limit: 500, p_offset: 0 });
  const head = ["user_id", "name", "email", "country", "roles", "plan", "status", "joined", "last_seen", "lessons_completed", "answers"];
  const lines = [head.join(",")].concat(((data ?? []) as any[]).map((u) => [`HL-${String(u.student_no).padStart(5, "0")}`, u.display_name, u.email, u.country, (u.roles ?? []).join(" "), u.is_premium ? "premium" : "free", u.status, u.created_at, u.last_seen, u.completed, u.attempts].map(esc).join(",")));
  return new NextResponse(lines.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="hanzilab-users.csv"' } });
}
