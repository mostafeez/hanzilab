import Link from "next/link";
import { requirePermission } from "@/lib/auth/guard";
import ClickRow from "@/components/ClickRow";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/format";
export const dynamic = "force-dynamic"; export const metadata = { title: "Users" };
const PAGE = 50;
type U = { id: string; student_no: number; display_name: string | null; email: string; status: string; country: string | null; created_at: string; last_seen: string | null; roles: string[]; is_premium: boolean; completed: number; attempts: number; total_count: number };

export default async function Users({ searchParams }: { searchParams: { q?: string; status?: string; role?: string; plan?: string; p?: string } }) {
  const { sb } = await requirePermission("users.read");
  const page = Math.max(0, Number(searchParams.p ?? 0) || 0);
  const { data, error } = await sb.rpc("admin_list_users", { p_q: searchParams.q ?? null, p_status: searchParams.status ?? null, p_role: searchParams.role ?? null, p_plan: searchParams.plan ?? null, p_limit: PAGE, p_offset: page * PAGE });
  const rows = (data ?? []) as U[]; const total = rows[0]?.total_count ?? 0;
  const qs = (o: Record<string, string | number | undefined>) => { const u = new URLSearchParams(); const m = { ...searchParams, ...o } as Record<string, string | number | undefined>; for (const k in m) if (m[k] !== undefined && m[k] !== "") u.set(k, String(m[k])); return `?${u}`; };
  const c = "border-b border-line px-2 py-2 align-middle";
  return (<div className="mx-auto max-w-[1400px]">
    <div className="mb-3 flex flex-wrap items-end gap-3"><div className="mr-auto"><h1 className="text-2xl font-bold">Users</h1><p className="text-sm text-muted">{total} matching. Click any row to open the user and take actions.</p></div>
      <a className="btn" href={`/control-center/users/export${qs({ p: undefined })}`}><Icon name="download" size={16} />Export CSV</a></div>
    <form className="mb-3 flex flex-wrap gap-2"><div className="relative min-w-56 flex-1"><Icon name="search" size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9" name="q" placeholder="Search by name, ID (HL-000001) or email" defaultValue={searchParams.q} /></div>
      <select className="input w-auto" name="status" defaultValue={searchParams.status ?? ""}><option value="">All status</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
      <select className="input w-auto" name="role" defaultValue={searchParams.role ?? ""}><option value="">All roles</option><option value="super_admin">Super admin</option><option value="admin">Admin</option><option value="content_manager">Content manager</option><option value="support_agent">Support agent</option></select>
      <select className="input w-auto" name="plan" defaultValue={searchParams.plan ?? ""}><option value="">Free and premium</option><option value="premium">Premium</option><option value="free">Free</option></select>
      <button className="btn btn-primary">Apply</button>{(searchParams.q || searchParams.status || searchParams.role || searchParams.plan) && <Link className="btn" href="/control-center/users">Clear</Link>}</form>
    {error && <p className="card text-muted">Could not load users. Run the latest migrations and check you have the users.read permission.</p>}
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface"><table className="w-full min-w-[1000px] border-collapse text-xs">
      <thead className="bg-brand-light text-left text-[11px] uppercase tracking-wide text-muted"><tr>{["User ID", "Name", "Email", "Country", "Roles", "Plan", "Status", "Joined", "Last seen", "Lessons", "Answers"].map((h) => <th key={h} className="px-2 py-2 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((u, n) => (<ClickRow key={u.id} href={`/control-center/users/${u.id}`} className={n % 2 ? "bg-bg/60" : ""}>
        <td className={`${c} font-mono`}>HL-{String(u.student_no).padStart(5, "0")}</td><td className={`${c} font-medium`}><Link href={`/control-center/users/${u.id}`} prefetch={false} className="hover:text-brand">{u.display_name ?? "-"}</Link></td><td className={`${c} text-muted`}>{u.email}</td><td className={c}>{u.country ?? "-"}</td>
        <td className={c}>{u.roles.map((r) => <span key={r} className="mr-1 rounded-full bg-brand-light px-2 py-0.5 text-brand">{r}</span>)}</td>
        <td className={c}><span className={`rounded-full px-2 py-0.5 ${u.is_premium ? "bg-ok-soft text-ok" : "bg-brand-light text-muted"}`}>{u.is_premium ? "Premium" : "Free"}</span></td>
        <td className={c}><span className={u.status === "suspended" ? "text-danger" : "text-ok"}>{u.status}</span></td>
        <td className={`${c} whitespace-nowrap text-muted`}>{fmtDate(u.created_at)}</td><td className={`${c} whitespace-nowrap text-muted`}>{fmtDate(u.last_seen)}</td><td className={`${c} text-center`}>{u.completed}</td><td className={`${c} text-center`}>{u.attempts}</td></ClickRow>))}</tbody></table>
      {rows.length === 0 && !error && <p className="p-6 text-center text-muted">No users match.</p>}</div>
    <div className="mt-3 flex items-center gap-2 text-sm"><span className="mr-auto text-muted">Showing {rows.length ? page * PAGE + 1 : 0}-{page * PAGE + rows.length} of {total}</span>{page > 0 && <Link className="btn" href={qs({ p: page - 1 })}>Previous</Link>}{(page + 1) * PAGE < total && <Link className="btn" href={qs({ p: page + 1 })}>Next</Link>}</div></div>);
}
