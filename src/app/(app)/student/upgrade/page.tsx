import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser, getShell } from "@/lib/auth/guard";
import { getSettings } from "@/lib/settings";
import PayFlow, { type PayMethod, type PayPlan } from "@/components/PayFlow";
import Icon from "@/components/Icon";
import { fmtDate, safeTz } from "@/lib/format";
import { cardEnabled } from "@/lib/payments/stripe";
export const dynamic = "force-dynamic"; export const metadata = { title: "Premium plans" };
const chip: Record<string, string> = { pending: "bg-brand-light text-brand", approved: "bg-ok-soft text-ok", rejected: "bg-danger-soft text-danger", refunded: "bg-brand-light text-muted" };

export default async function Premium({ searchParams }: { searchParams: { plan?: string; method?: string; ok?: string; err?: string } }) {
  const cfg = await getSettings(); if (!cfg.premium_enabled) notFound();
  const { sb } = await requireUser();
  const [plans, methods, pays, ents, shell] = await Promise.all([
    sb.from("subscription_plans").select("id, name, price_cents, currency, duration_days, description, features, badge").eq("is_active", true).order("sort_order").order("price_cents").limit(6),
    sb.from("payment_methods").select("id, name, brand, logo_path, qr_path, account_label, account_value, instructions, fields").eq("is_active", true).order("sort_order"),
    sb.from("payments").select("id, amount_cents, currency, reference, status, created_at, review_note, invoice_no, subscription_plans(name)").order("created_at", { ascending: false }).limit(10),
    sb.from("user_entitlements").select("expires_at").eq("scope", "all_premium").order("expires_at", { ascending: false, nullsFirst: true }).limit(5),
    getShell(),
  ]);
  const tz = safeTz(shell?.profile?.timezone), now = Date.now();
  const url = (p: string | null) => (p ? sb.storage.from("payment-assets").getPublicUrl(p).data.publicUrl : null);
  const payMethods: PayMethod[] = (methods.data ?? []).map((m: any) => ({ id: m.id, name: m.name, brand: m.brand, logo_url: url(m.logo_path), qr_url: url(m.qr_path), account_label: m.account_label, account_value: m.account_value, instructions: m.instructions, fields: m.fields ?? [] }));
  const payPlans: PayPlan[] = (plans.data ?? []).map((p: any) => ({ ...p, features: p.features ?? [] }));
  const active = (ents.data ?? []).find((e) => !e.expires_at || new Date(e.expires_at).getTime() > now), pending = (pays.data ?? []).filter((p) => p.status === "pending");
  return (<div className="mx-auto max-w-5xl space-y-4 md:space-y-6"><div><h1 className="text-xl font-bold md:text-2xl">Premium plans</h1><p className="text-sm text-muted">Unlock every premium lesson, mock exam and resource.</p></div>
    {active && <div className="card flex items-center gap-3 border-ok"><Icon name="trophy" className="text-ok" size={22} /><div><b>Premium is active</b><p className="text-sm text-muted">{active.expires_at ? `Until ${fmtDate(active.expires_at, tz)}` : "No expiry date"}</p></div></div>}
    {pending.length > 0 && <div className="card border-brand"><div className="flex items-center gap-2 font-semibold"><Icon name="clock" className="text-brand" />Payment pending approval</div><p className="mt-1 text-sm text-muted">Please wait while the authority reviews your payment and approves your plan. We will notify you here as soon as it is done.</p></div>}
    {payPlans.length === 0 ? <p className="card text-muted">No plans are available yet.</p> : <PayFlow plans={payPlans} methods={payMethods} cardEnabled={cardEnabled()} initialPlan={searchParams.plan} initialMethod={searchParams.method} error={searchParams.err} tz={tz} />}
    {(pays.data ?? []).length > 0 && <section><h2 className="mb-2 font-semibold">Your payments and invoices</h2><div className="space-y-2">{(pays.data ?? []).map((p: any) => (<Link key={p.id} href={`/student/invoice/${p.id}`} className="card flex flex-wrap items-center gap-2 py-3 text-sm active:scale-[.99]"><span className="mr-auto min-w-0"><b>{p.subscription_plans?.name}</b> · {(p.amount_cents / 100).toFixed(2)} {p.currency}<span className="block truncate text-xs text-muted">{p.invoice_no} · {fmtDate(p.created_at, tz)}{p.review_note ? ` · ${p.review_note}` : ""}</span></span><span className={`rounded-full px-2.5 py-0.5 text-xs ${chip[p.status]}`}>{p.status === "pending" ? "pending approval" : p.status}</span><span className="flex items-center gap-1 text-xs text-brand"><Icon name="file" size={14} />Invoice</span></Link>))}</div></section>}</div>);
}
