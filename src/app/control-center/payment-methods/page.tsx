import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import PayLogo from "@/components/PayLogo";
import Icon from "@/components/Icon";
import { deleteMethod, saveMethod } from "../ops-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Payment methods" };
const BRANDS = ["bkash", "nagad", "rocket", "bank", "alipay", "wechat", "paypal", "generic"];

function Form({ m, url }: { m?: any; url: (p: string | null) => string | null }) {
  const fieldsText = ((m?.fields ?? []) as { key: string; label: string; required?: boolean }[]).map((f) => `${f.key}|${f.label}${f.required ? "|required" : ""}`).join("\n");
  return (<form action={saveMethod} className="grid gap-3 sm:grid-cols-2">{m && <input type="hidden" name="id" value={m.id} />}
    {!m && <label className="block text-sm">Code (letters, e.g. bkash)<input className="input mt-1" name="code" required minLength={2} maxLength={40} /></label>}
    <label className="block text-sm">Name shown to students<input className="input mt-1" name="name" defaultValue={m?.name} required maxLength={60} /></label>
    <label className="block text-sm">Logo style (used when you upload no logo)<select className="input mt-1" name="brand" defaultValue={m?.brand ?? "generic"}>{BRANDS.map((b) => <option key={b}>{b}</option>)}</select></label>
    <label className="block text-sm">Order (small shows first)<input className="input mt-1" name="sort" type="number" min={0} defaultValue={m?.sort_order ?? 0} /></label>
    <label className="block text-sm">Account label (e.g. bKash number)<input className="input mt-1" name="account_label" defaultValue={m?.account_label ?? ""} maxLength={60} /></label>
    <label className="block text-sm">Account number / address<input className="input mt-1" name="account_value" defaultValue={m?.account_value ?? ""} maxLength={200} /></label>
    <label className="block text-sm sm:col-span-2">Instructions shown to students<textarea className="input mt-1" name="instructions" rows={4} defaultValue={m?.instructions ?? ""} maxLength={2000} /></label>
    <label className="block text-sm sm:col-span-2">Details the student must enter, one per line as <code>key|Label|required</code><textarea className="input mt-1 font-mono text-xs" name="fields" rows={3} defaultValue={fieldsText} placeholder={"sender|Your bKash number|required"} /></label>
    <label className="block text-sm">Logo picture (PNG, JPG, WebP, max 1 MB){m?.logo_path && <span className="mb-1 mt-1 flex items-center gap-2"><img src={url(m.logo_path)!} alt="" className="h-8 rounded border border-line bg-white object-contain p-0.5" /><span className="flex items-center gap-1 text-xs"><input type="checkbox" name="remove_logo" /> remove</span></span>}<input className="input mt-1" type="file" name="logo" accept="image/png,image/jpeg,image/webp" /></label>
    <label className="block text-sm">QR code picture{m?.qr_path && <span className="mb-1 mt-1 flex items-center gap-2"><img src={url(m.qr_path)!} alt="" className="h-12 w-12 rounded border border-line bg-white object-contain p-0.5" /><span className="flex items-center gap-1 text-xs"><input type="checkbox" name="remove_qr" /> remove</span></span>}<input className="input mt-1" type="file" name="qr" accept="image/png,image/jpeg,image/webp" /></label>
    <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="active" defaultChecked={m?.is_active ?? true} /> Show this method to students</label>
    <div className="sm:col-span-2"><SubmitButton pendingText="Saving…"><Icon name="check" size={15} />{m ? "Save method" : "Add method"}</SubmitButton></div></form>);
}
export default async function Page({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const { sb } = await requirePermission("payments.read");
  const { data } = await sb.from("payment_methods").select("*").order("sort_order");
  const url = (p: string | null) => (p ? sb.storage.from("payment-assets").getPublicUrl(p).data.publicUrl : null);
  return (<div className="mx-auto max-w-5xl space-y-5"><div><h1 className="text-xl font-bold md:text-2xl">Payment methods</h1><p className="text-sm text-muted">Each method has its own logo, instructions, QR picture and the details students must enter. Edit the seven samples to match how you really get paid, and hide the ones you do not use.</p></div>
    {searchParams.ok && <p role="status" className="rounded-xl bg-ok-soft p-3 text-sm text-ok">{searchParams.ok}</p>}{searchParams.err && <p role="alert" className="rounded-xl bg-danger-soft p-3 text-sm text-danger">{searchParams.err}</p>}
    <div className="grid gap-4 lg:grid-cols-2">{(data ?? []).map((m) => (<details key={m.id} className={`card ${m.is_active ? "" : "opacity-60"}`}><summary className="flex cursor-pointer items-center gap-3"><PayLogo brand={m.brand} name={m.name} url={url(m.logo_path)} size="sm" /><span className="flex-1 font-medium">{m.name}</span><span className={`rounded-full px-2 py-0.5 text-xs ${m.is_active ? "bg-ok-soft text-ok" : "bg-brand-light text-muted"}`}>{m.is_active ? "shown" : "hidden"}</span></summary>
      <div className="mt-4"><Form m={m} url={url} /><form action={deleteMethod} className="mt-3 border-t border-line pt-3"><input type="hidden" name="id" value={m.id} /><SubmitButton className="btn text-danger" pendingText="…"><Icon name="trash" size={14} />Delete method</SubmitButton></form></div></details>))}</div>
    <details className="card" open={(data ?? []).length === 0}><summary className="cursor-pointer font-semibold">Add a new payment method</summary><div className="mt-4"><Form url={url} /></div></details></div>);
}
