import Link from "next/link";
import { requirePermission, hasPerm } from "@/lib/auth/guard";
import ClickRow from "@/components/ClickRow";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/format";
import { extendSubscription, revokeSubscription } from "../manage-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Subscriptions" };
const TABS = [["active", "Active"], ["expired", "Expired"], ["", "All"]];

export default async function Page({ searchParams }: { searchParams: { status?: string } }) {
  const { sb } = await requirePermission("payments.read"); const status = searchParams.status ?? "active";
  const [{ data }, canWrite] = await Promise.all([sb.rpc("admin_list_subscriptions", { p_status: status || null }), hasPerm("payments.write")]);
  const rows = (data ?? []) as any[]; const soon = Date.now() + 7 * 864e5;
  const expiring = rows.filter((r) => r.expires_at && new Date(r.expires_at).getTime() > Date.now() && new Date(r.expires_at).getTime() < soon).length;
  const left = (e: string | null) => (e ? Math.ceil((new Date(e).getTime() - Date.now()) / 864e5) : null);
  const c = "border-b border-line px-3 py-2.5 align-middle";
  return (<div className="mx-auto max-w-6xl"><div className="mb-4 flex flex-wrap items-end gap-3"><div className="mr-auto"><h1 className="text-2xl font-bold">Subscriptions</h1><p className="text-sm text-muted">Everyone with premium access, from payments or granted by an admin.</p></div><Link href="/control-center/payments" className="btn"><Icon name="card" size={16} />Review payments</Link></div>
    <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="card p-4"><div className="text-2xl font-bold">{rows.length}</div><div className="text-sm text-muted">Shown</div></div><div className="card p-4"><div className="text-2xl font-bold">{expiring}</div><div className="text-sm text-muted">Expiring within 7 days</div></div><div className="card p-4"><div className="text-2xl font-bold">{rows.filter((r) => r.status === "lifetime").length}</div><div className="text-sm text-muted">No expiry</div></div></div>
    <div className="mb-3 flex gap-2">{TABS.map(([k, l]) => <Link key={l} href={`?status=${k}`} className={`rounded-xl px-3 py-1.5 text-sm ${status === k ? "bg-brand text-white" : "bg-brand-light text-muted"}`}>{l}</Link>)}</div>
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface"><table className="w-full min-w-[820px] border-collapse text-sm"><thead className="bg-brand-light text-left text-[11px] uppercase tracking-wide text-muted"><tr>{["Student", "Plan", "Source", "Started", "Expires", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => { const d = left(r.expires_at); return (<ClickRow key={r.ent_id} href={`/control-center/users/${r.user_id}`}>
        <td className={c}><b>{r.display_name ?? "-"}</b><span className="block text-xs text-muted">{r.email} · HL-{String(r.student_no).padStart(5, "0")}</span></td><td className={c}>{r.plan_name ?? (r.source === "admin" ? "Admin grant" : "-")}</td><td className={`${c} text-xs text-muted`}>{r.source === "admin" ? "Admin" : "Payment"}</td><td className={`${c} whitespace-nowrap text-xs`}>{fmtDate(r.starts)}</td>
        <td className={`${c} whitespace-nowrap text-xs`}>{r.expires_at ? `${fmtDate(r.expires_at)}${d !== null && d > 0 ? ` (${d}d left)` : ""}` : "No expiry"}</td>
        <td className={c}><span className={`rounded-full px-2.5 py-0.5 text-xs ${r.status === "expired" ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"}`}>{r.status}</span></td>
        <td className={c}>{canWrite && <div className="flex gap-1"><form action={extendSubscription} className="flex gap-1"><input type="hidden" name="user" value={r.user_id} /><input type="hidden" name="ent" value={r.ent_id} /><input type="hidden" name="days" value="30" /><button className="btn px-2 py-1 text-xs" disabled={!r.expires_at}>+30d</button></form><form action={revokeSubscription}><input type="hidden" name="user" value={r.user_id} /><input type="hidden" name="ent" value={r.ent_id} /><button className="btn px-2 py-1 text-xs text-danger">Revoke</button></form></div>}</td></ClickRow>); })}</tbody></table>
      {rows.length === 0 && <p className="p-8 text-center text-muted">No subscriptions here.</p>}</div></div>);
}
