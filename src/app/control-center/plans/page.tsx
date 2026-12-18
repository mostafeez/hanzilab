import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import Icon from "@/components/Icon";
import { deletePlan, savePlan, togglePlan, updatePlan } from "../ops-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Plans and offers" };

function Fields({ p }: { p?: any }) {
  return (<><label className="block text-sm">Name<input className="input mt-1" name="name" defaultValue={p?.name} required maxLength={80} /></label>
    <label className="block text-sm">Badge (optional, e.g. Most popular)<input className="input mt-1" name="badge" defaultValue={p?.badge ?? ""} maxLength={30} /></label>
    <label className="block text-sm">Price<input className="input mt-1" name="price" type="number" step="0.01" min="0" defaultValue={p ? p.price_cents / 100 : ""} required /></label>
    <label className="block text-sm">Currency (3 letters)<input className="input mt-1" name="currency" defaultValue={p?.currency ?? "USD"} maxLength={3} minLength={3} required /></label>
    <label className="block text-sm">Duration in days (empty = no expiry)<input className="input mt-1" name="days" type="number" min="1" defaultValue={p?.duration_days ?? ""} /></label>
    <label className="block text-sm">Card order (small number shows first)<input className="input mt-1" name="sort" type="number" min="0" defaultValue={p?.sort_order ?? 0} /></label>
    <label className="block text-sm sm:col-span-2">Short description<input className="input mt-1" name="description" defaultValue={p?.description ?? ""} maxLength={300} /></label>
    <label className="block text-sm sm:col-span-2">Features (one per line, up to 8)<textarea className="input mt-1" name="features" rows={4} defaultValue={(p?.features ?? []).join("\n")} /></label>
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="premium" defaultChecked={p?.grants_all_premium ?? true} /> Unlocks all premium content</label></>);
}
export default async function Page() {
  const { sb } = await requirePermission("settings.read");
  const { data } = await sb.from("subscription_plans").select("*").order("sort_order").order("price_cents");
  return (<div className="mx-auto max-w-5xl space-y-6"><div><h1 className="text-2xl font-bold">Plans and offers</h1><p className="text-sm text-muted">These become the cards on the student Premium page. Prices, wording and order are all editable here. The first three active plans fill the page nicely.</p></div>
    <div className="grid gap-5 lg:grid-cols-2">{(data ?? []).map((p) => (<div key={p.id} className={`card ${p.is_active ? "" : "opacity-60"}`}>
      <form action={updatePlan} className="grid gap-3 sm:grid-cols-2"><input type="hidden" name="id" value={p.id} /><div className="sm:col-span-2 flex items-center justify-between"><b>{p.name} <span className="font-mono text-xs font-normal text-muted">{p.code}</span></b><span className={`rounded-full px-2 py-0.5 text-xs ${p.is_active ? "bg-ok-soft text-ok" : "bg-brand-light text-muted"}`}>{p.is_active ? "shown to students" : "hidden"}</span></div><Fields p={p} /><div className="sm:col-span-2"><SubmitButton pendingText="Saving…">Save plan</SubmitButton></div></form>
      <div className="mt-3 flex gap-2 border-t border-line pt-3"><form action={togglePlan}><input type="hidden" name="id" value={p.id} /><input type="hidden" name="active" value={String(!p.is_active)} /><SubmitButton className="btn" pendingText="…">{p.is_active ? "Hide" : "Show"}</SubmitButton></form><form action={deletePlan}><input type="hidden" name="id" value={p.id} /><SubmitButton className="btn text-danger" pendingText="…"><Icon name="trash" size={14} />Delete</SubmitButton></form></div></div>))}</div>
    <form action={savePlan} className="card grid gap-3 sm:grid-cols-2"><h2 className="font-semibold sm:col-span-2">Add a new plan</h2><label className="block text-sm">Code (letters, e.g. half-year)<input className="input mt-1" name="code" required minLength={2} maxLength={40} /></label><div className="hidden sm:block" /><Fields /><div className="sm:col-span-2"><SubmitButton pendingText="Adding…"><Icon name="plus" size={15} />Add plan</SubmitButton></div></form></div>);
}
