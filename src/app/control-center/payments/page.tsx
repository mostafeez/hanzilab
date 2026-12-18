import Link from "next/link";
import { requirePermission } from "@/lib/auth/guard";
import ClickRow from "@/components/ClickRow";
import Icon from "@/components/Icon";
import { fmtDateTime, money } from "@/lib/format";
export const dynamic = "force-dynamic"; export const metadata = { title: "Payments" };
const TABS = [["pending", "Pending"], ["approved", "Approved"], ["rejected", "Rejected"], ["refunded", "Refunded"], ["all", "All"]];
const chip: Record<string, string> = { pending: "bg-brand-light text-brand", approved: "bg-ok-soft text-ok", rejected: "bg-danger-soft text-danger", refunded: "bg-brand-light text-muted" };

export default async function Page({ searchParams }: { searchParams: { status?: string; q?: string } }) {
  const { sb } = await requirePermission("payments.read"); const status = searchParams.status ?? "pending";
  let q = sb.from("payments").select("id, user_id, amount_cents, currency, method, reference, status, admin_seen, created_at, promo_code, subscription_plans(name)").order("created_at", { ascending: false }).limit(100);
  if (status !== "all") q = q.eq("status", status); if (searchParams.q) q = q.ilike("reference", `%${searchParams.q.replace(/[%_]/g, "")}%`);
  const [{ data }, counts] = await Promise.all([q, Promise.all(["pending", "approved", "rejected", "refunded"].map((s) => sb.from("payments").select("id", { count: "exact", head: true }).eq("status", s)))]);
  const rows = (data ?? []) as any[]; const ids = [...new Set(rows.map((r) => r.user_id))];
  const { data: profs } = ids.length ? await sb.from("profiles").select("id, display_name, student_no").in("id", ids) : { data: [] as any[] };
  const who = new Map((profs ?? []).map((p: any) => [p.id, p])); const cnt: Record<string, number> = { pending: counts[0].count ?? 0, approved: counts[1].count ?? 0, rejected: counts[2].count ?? 0, refunded: counts[3].count ?? 0 };
  const c = "border-b border-line px-3 py-2.5 align-middle";
  return (<div className="mx-auto max-w-6xl"><h1 className="text-2xl font-bold">Payments</h1><p className="mb-4 text-sm text-muted">Open a payment to check the proof and details, then approve or reject. A red dot means you have not opened it yet.</p>
    <div className="mb-3 flex flex-wrap items-center gap-2">{TABS.map(([k, l]) => <Link key={k} href={`?status=${k}`} className={`rounded-xl px-3 py-1.5 text-sm ${status === k ? "bg-brand text-white" : "bg-brand-light text-muted"}`}>{l}{k !== "all" && <span className="ml-1.5 opacity-80">{cnt[k]}</span>}</Link>)}
      <form className="ml-auto flex gap-1"><input type="hidden" name="status" value={status} /><input className="input w-48 py-1.5" name="q" placeholder="Search reference" defaultValue={searchParams.q} /><button className="btn px-3"><Icon name="search" size={15} /></button></form></div>
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface"><table className="w-full min-w-[820px] border-collapse text-sm"><thead className="bg-brand-light text-left text-[11px] uppercase tracking-wide text-muted"><tr>{["", "Student", "Plan", "Amount", "Method", "Reference", "Submitted", "Status"].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{rows.map((r) => { const u: any = who.get(r.user_id); const unseen = r.status === "pending" && !r.admin_seen;
        return (<ClickRow key={r.id} href={`/control-center/payments/${r.id}`}><td className={`${c} w-6`}>{unseen && <span className="block h-2.5 w-2.5 rounded-full bg-danger" aria-label="Not opened yet" />}</td>
          <td className={`${c} ${unseen ? "font-semibold" : ""}`}>{u?.display_name ?? "-"}<span className="block font-mono text-xs text-muted">HL-{String(u?.student_no ?? 0).padStart(5, "0")}</span></td><td className={c}>{r.subscription_plans?.name}</td><td className={`${c} font-medium`}>{money(r.amount_cents, r.currency)}{r.promo_code && <span className="block text-[11px] font-normal text-ok">promo {r.promo_code}</span>}</td><td className={c}>{r.method}</td><td className={`${c} font-mono text-xs`}>{r.reference}</td><td className={`${c} whitespace-nowrap text-xs text-muted`}>{fmtDateTime(r.created_at, "UTC")}</td>
          <td className={c}><span className={`rounded-full px-2.5 py-0.5 text-xs ${chip[r.status]}`}>{r.status}</span></td></ClickRow>); })}</tbody></table>
      {rows.length === 0 && <p className="p-8 text-center text-muted">Nothing here.</p>}</div></div>);
}
