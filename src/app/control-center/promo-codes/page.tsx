import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import PromoCodeInput from "@/components/PromoCodeInput";
import Icon from "@/components/Icon";
import { fmtDate } from "@/lib/format";
import { createPromo, deletePromo, togglePromo } from "../ops-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Promo codes" };
export default async function Page({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const { sb } = await requirePermission("payments.read");
  const [{ data }, { data: plans }] = await Promise.all([sb.from("promo_codes").select("id, code, percent, max_uses, uses, expires_at, is_active, note, subscription_plans(name)").order("created_at", { ascending: false }), sb.from("subscription_plans").select("id, name").order("sort_order")]);
  return (<div className="mx-auto max-w-5xl space-y-5"><div><h1 className="text-xl font-bold md:text-2xl">Promo codes</h1><p className="text-sm text-muted">Students type a code on the payment form and see the discount instantly. It is also printed on their invoice.</p></div>
    {searchParams.ok && <p role="status" className="rounded-xl bg-ok-soft p-3 text-sm text-ok">{searchParams.ok}</p>}{searchParams.err && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{searchParams.err}</p>}
    <form action={createPromo} className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-3"><h2 className="font-semibold sm:col-span-2 lg:col-span-3">Create a promo code</h2>
      <PromoCodeInput /><label className="block text-sm">Discount percent<input className="input mt-1" name="percent" type="number" min={1} max={100} required placeholder="20" /></label>
      <label className="block text-sm">Max uses (empty = unlimited)<input className="input mt-1" name="max_uses" type="number" min={1} /></label><label className="block text-sm">Expires on (optional)<input className="input mt-1" name="expires_at" type="date" /></label>
      <label className="block text-sm">Only for plan (optional)<select className="input mt-1" name="plan"><option value="">All plans</option>{(plans ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label><label className="block text-sm">Note (only you see it)<input className="input mt-1" name="note" maxLength={200} /></label>
      <div className="sm:col-span-2 lg:col-span-3"><SubmitButton pendingText="Creating…"><Icon name="plus" size={15} />Create code</SubmitButton></div></form>
    <div className="overflow-x-auto rounded-2xl border border-line bg-surface"><table className="w-full min-w-[640px] border-collapse text-sm"><thead className="bg-brand-light text-left text-[11px] uppercase tracking-wide text-muted"><tr>{["Code", "Discount", "Used", "Plan", "Expires", "Status", ""].map((h) => <th key={h} className="px-3 py-2 font-semibold">{h}</th>)}</tr></thead>
      <tbody>{((data ?? []) as any[]).map((c) => { const expired = c.expires_at && new Date(c.expires_at) < new Date(), full = c.max_uses && c.uses >= c.max_uses; return (<tr key={c.id} className="border-t border-line"><td className="px-3 py-2.5"><span className="font-mono font-semibold">{c.code}</span>{c.note && <span className="block text-xs text-muted">{c.note}</span>}</td><td className="px-3 py-2.5 font-medium text-ok">{c.percent}% off</td><td className="px-3 py-2.5">{c.uses}{c.max_uses ? ` / ${c.max_uses}` : ""}</td><td className="px-3 py-2.5 text-xs">{c.subscription_plans?.name ?? "All"}</td><td className="px-3 py-2.5 text-xs">{c.expires_at ? fmtDate(c.expires_at) : "Never"}</td>
        <td className="px-3 py-2.5"><span className={`rounded-full px-2 py-0.5 text-xs ${!c.is_active || expired || full ? "bg-danger-soft text-danger" : "bg-ok-soft text-ok"}`}>{!c.is_active ? "off" : expired ? "expired" : full ? "used up" : "active"}</span></td>
        <td className="px-3 py-2.5"><div className="flex gap-1"><form action={togglePromo}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={String(!c.is_active)} /><button className="btn px-2.5 py-1 text-xs">{c.is_active ? "Turn off" : "Turn on"}</button></form><form action={deletePromo}><input type="hidden" name="id" value={c.id} /><button className="btn px-2.5 py-1 text-xs text-danger" aria-label={`Delete ${c.code}`}><Icon name="trash" size={13} /></button></form></div></td></tr>); })}</tbody></table>
      {(data ?? []).length === 0 && <p className="p-6 text-center text-muted">No promo codes yet.</p>}</div></div>);
}
