"use client";
import { useEffect, useState, useTransition } from "react";
import Icon from "./Icon";
import PayLogo from "./PayLogo";
import SubmitButton from "./SubmitButton";
import { quotePromo, startCardPayment, submitPayment } from "@/app/(app)/student/actions";

export type PayPlan = { id: string; name: string; price_cents: number; currency: string; duration_days: number | null; description: string | null; features: string[]; badge: string | null };
export type PayMethod = { id: string; name: string; brand: string; logo_url: string | null; qr_url: string | null; account_label: string | null; account_value: string | null; instructions: string | null; fields: { key: string; label: string; required?: boolean }[] };
type Quote = { valid: boolean; message: string | null; price_cents: number; discount_cents: number; final_cents: number; percent: number; currency: string } | { error: string };
const money = (c: number, cur: string) => `${(c / 100).toFixed(2)} ${cur}`;

const CARD: PayMethod = { id: "__card", name: "Credit / debit card", brand: "card", logo_url: null, qr_url: null, account_label: null, account_value: null, instructions: "You will be taken to a secure card page to pay. Your plan activates automatically as soon as the payment is confirmed, with no proof or waiting for approval.", fields: [] };
export default function PayFlow({ plans, methods: manual, cardEnabled, initialPlan, initialMethod, error, tz }: { plans: PayPlan[]; methods: PayMethod[]; cardEnabled?: boolean; initialPlan?: string; initialMethod?: string; error?: string; tz: string }) {
  const [planId, setPlanId] = useState<string | null>(initialPlan ?? null), [methodId, setMethodId] = useState<string | null>(initialMethod ?? null), [choosing, setChoosing] = useState(Boolean(initialMethod));
  const [promo, setPromo] = useState(""), [quote, setQuote] = useState<Quote | null>(null), [, start] = useTransition(), [now, setNow] = useState<Date | null>(null), [copied, setCopied] = useState(false);
  const methods = cardEnabled ? [CARD, ...manual] : manual; const isCard = methodId === "__card";
  const plan = plans.find((p) => p.id === planId) ?? null, method = methods.find((m) => m.id === methodId) ?? null;
  const step = method ? 3 : choosing ? 2 : 1;
  const close = () => { setPlanId(null); setMethodId(null); setChoosing(false); setPromo(""); setQuote(null); };
  useEffect(() => { if (!plan) return; const k = (e: KeyboardEvent) => e.key === "Escape" && close(); document.addEventListener("keydown", k); document.body.style.overflow = "hidden"; return () => { document.removeEventListener("keydown", k); document.body.style.overflow = ""; }; }, [plan]);
  useEffect(() => { if (!method) return; setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, [method]);
  useEffect(() => { if (!plan || step < 3) return; const t = setTimeout(() => start(async () => setQuote(await quotePromo(plan.id, promo))), promo ? 450 : 0); return () => clearTimeout(t); }, [plan?.id, promo, step]);   // live price while typing
  const q = quote && !("error" in quote) ? quote : null, final = q ? q.final_cents : plan?.price_cents ?? 0;

  return (<>
    <div className="grid gap-3 md:grid-cols-3 md:gap-5">{plans.map((p) => (<div key={p.id} className={`card relative flex flex-col ${p.badge ? "ring-2 ring-brand" : ""}`}>
      {p.badge && <span className="absolute -top-2.5 left-1/2 -translate-x-1/2 rounded-full bg-brand px-3 py-0.5 text-[11px] font-semibold text-white">{p.badge}</span>}
      <h2 className="text-base font-semibold md:text-lg">{p.name}</h2><div className="mt-1"><span className="text-2xl font-bold text-brand md:text-3xl">{(p.price_cents / 100).toFixed(2)}</span> <span className="text-xs text-muted md:text-sm">{p.currency}{p.duration_days ? ` / ${p.duration_days} days` : ""}</span></div>
      {p.description && <p className="mt-1 text-xs text-muted md:text-sm">{p.description}</p>}
      <ul className="my-3 flex-1 space-y-1 text-xs md:text-sm">{p.features.map((x) => <li key={x} className="flex gap-2"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul>
      <button onClick={() => { setPlanId(p.id); setMethodId(null); setChoosing(false); }} className={`btn w-full ${p.badge ? "btn-primary" : ""}`}>Choose {p.name}</button></div>))}</div>

    {plan && (<div className="sheet-back" onMouseDown={(e) => e.target === e.currentTarget && close()}><div className="sheet" role="dialog" aria-modal="true" aria-label={`Pay for ${plan.name}`}>
      <div className="sticky top-0 z-10 flex items-center gap-3 border-b border-line bg-surface/95 px-4 py-3 backdrop-blur">
        <div className="flex flex-1 items-center gap-1.5 text-[11px] text-muted">{["Plan", "Method", "Pay"].map((l, i) => (<span key={l} className="flex items-center gap-1.5"><span className={`grid h-5 w-5 place-items-center rounded-full text-[10px] font-semibold transition ${step > i + 1 ? "bg-ok text-white" : step === i + 1 ? "bg-brand text-white" : "bg-brand-light text-muted"}`}>{step > i + 1 ? <Icon name="check" size={11} /> : i + 1}</span><span className={step === i + 1 ? "font-medium text-ink" : ""}>{l}</span>{i < 2 && <span className="h-px w-4 bg-line" />}</span>))}</div>
        <button onClick={close} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full text-muted transition hover:bg-brand-light active:scale-90"><Icon name="x" size={18} /></button></div>

      <div className="p-4 md:p-6">
        {error && <p role="alert" className="mb-3 rounded-xl bg-danger-soft p-3 text-sm text-danger">{error}</p>}
        {step === 1 && <div className="pop"><div className="flex items-start justify-between gap-3"><div><h2 className="text-xl font-bold">{plan.name}</h2>{plan.badge && <span className="rounded-full bg-brand-light px-2 py-0.5 text-[11px] text-brand">{plan.badge}</span>}</div><div className="text-right"><div className="text-3xl font-bold text-brand">{(plan.price_cents / 100).toFixed(2)}</div><div className="text-xs text-muted">{plan.currency}{plan.duration_days ? ` for ${plan.duration_days} days` : ", no expiry"}</div></div></div>
          {plan.description && <p className="mt-3 text-sm text-muted">{plan.description}</p>}<ul className="mt-4 space-y-2 text-sm">{plan.features.map((x) => <li key={x} className="flex gap-2"><span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full bg-ok-soft text-ok"><Icon name="check" size={12} /></span>{x}</li>)}</ul>
          <button onClick={() => setChoosing(true)} className="btn btn-primary mt-6 w-full py-3">Continue to payment method<Icon name="right" size={16} /></button></div>}

        {step === 2 && <div className="pop"><h2 className="text-lg font-bold">Choose a payment method</h2><p className="mb-4 text-sm text-muted">{plan.name}: {money(plan.price_cents, plan.currency)}</p>
          {methods.length === 0 ? <p className="rounded-xl bg-brand-light p-3 text-sm text-muted">No payment methods are available yet. Please contact support.</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{methods.map((m) => (<button key={m.id} onClick={() => setMethodId(m.id)} className="flex flex-col items-center gap-2 rounded-2xl border border-line bg-surface p-3 transition hover:-translate-y-0.5 hover:border-brand hover:shadow-md active:scale-95"><PayLogo brand={m.brand} name={m.name} url={m.logo_url} /><span className="text-xs font-medium">{m.name}</span></button>))}</div>}
          <button onClick={() => setChoosing(false)} className="btn mt-5 w-full"><Icon name="left" size={15} />Back</button></div>}

        {step === 3 && method && <div className="pop space-y-4">
          <div className="flex items-center gap-3 rounded-2xl bg-brand-light p-3"><PayLogo brand={method.brand} name={method.name} url={method.logo_url} size="lg" /><div className="min-w-0 flex-1"><div className="text-xs text-muted">Paying with</div><div className="truncate font-semibold">{method.name}</div></div><button onClick={() => setMethodId(null)} className="btn px-3 py-1 text-xs">Change</button></div>
          <div className="rounded-2xl border border-line p-3"><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Icon name="note" size={16} className="text-brand" />How to pay</h3>
            {method.account_value && <div className="mb-2 flex items-center gap-2 rounded-xl bg-bg p-2.5"><div className="min-w-0 flex-1"><div className="text-[11px] text-muted">{method.account_label ?? "Send to"}</div><div className="truncate font-mono text-sm font-semibold">{method.account_value}</div></div><button type="button" onClick={() => { navigator.clipboard?.writeText(method.account_value!); setCopied(true); setTimeout(() => setCopied(false), 1500); }} className="btn px-2.5 py-1 text-xs">{copied ? <><Icon name="check" size={13} />Copied</> : "Copy"}</button></div>}
            {method.instructions && <p className="whitespace-pre-wrap text-sm text-muted">{method.instructions}</p>}
            {method.qr_url && <div className="mt-3 text-center"><img src={method.qr_url} alt={`QR code for paying with ${method.name}`} className="mx-auto h-44 w-44 rounded-xl border border-line bg-white object-contain p-2" /><p className="mt-1 text-[11px] text-muted">Scan this code in the {method.name} app</p></div>}</div>

          {isCard ? (<form action={startCardPayment} className="space-y-3"><input type="hidden" name="plan" value={plan.id} /><input type="hidden" name="promo" value={q?.valid ? promo : ""} />
            <div className="rounded-2xl border border-line p-3"><label className="block text-xs">Promo code<span className="mt-1 flex items-center gap-2"><span className="relative flex-1"><Icon name="tag" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9 uppercase" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} maxLength={30} placeholder="Have a code?" autoComplete="off" /></span></span></label>
              {promo && q && <p role="status" className={`pop mt-1.5 text-xs ${q.valid ? "text-ok" : "text-danger"}`}>{q.valid ? `${q.message}: you save ${money(q.discount_cents, q.currency)}` : q.message}</p>}
              <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt className="text-muted">{plan.name} plan</dt><dd>{money(plan.price_cents, plan.currency)}</dd></div>
                {q && q.discount_cents > 0 && <div className="pop flex justify-between text-ok"><dt>Promo {promo} (-{q.percent}%)</dt><dd>-{money(q.discount_cents, q.currency)}</dd></div>}
                <div className="flex justify-between border-t border-line pt-1.5 text-base font-bold"><dt>Total to pay</dt><dd className="text-brand">{money(final, plan.currency)}</dd></div></dl></div>
            <SubmitButton className="btn btn-primary w-full py-3" pendingText="Opening the secure card page…"><Icon name="lock" size={16} />Pay securely with card</SubmitButton>
            <p className="text-center text-[11px] text-muted">You will return here after paying. Premium starts automatically once the payment is confirmed.</p></form>) : (<form action={submitPayment} className="space-y-3"><input type="hidden" name="plan" value={plan.id} /><input type="hidden" name="method" value={method.id} /><input type="hidden" name="promo" value={q?.valid ? promo : ""} />
            <label className="block text-xs">Payment date and time (automatic)<input className="input mt-1 bg-bg text-sm" readOnly value={now ? now.toLocaleString([], { dateStyle: "medium", timeStyle: "medium", timeZone: tz }) : ""} /></label>
            {method.fields.map((f) => <label key={f.key} className="block text-xs">{f.label}{f.required ? " *" : ""}<input className="input mt-1" name={`f_${f.key}`} required={Boolean(f.required)} maxLength={120} /></label>)}
            <label className="block text-xs">Transaction ID / reference *<input className="input mt-1" name="reference" required minLength={4} maxLength={100} placeholder="e.g. the TrxID from your receipt" /></label>
            <label className="block text-xs">Payment proof (screenshot, photo or PDF, max 5 MB) *<input className="input mt-1" type="file" name="proof" required accept="image/png,image/jpeg,image/webp,application/pdf" /></label>
            <label className="block text-xs">Note (optional)<input className="input mt-1" name="note" maxLength={300} /></label>
            <div className="rounded-2xl border border-line p-3"><label className="block text-xs">Promo code<span className="mt-1 flex items-center gap-2"><span className="relative flex-1"><Icon name="tag" size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" /><input className="input pl-9 uppercase" value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} maxLength={30} placeholder="Have a code?" autoComplete="off" /></span></span></label>
              {promo && q && <p role="status" className={`pop mt-1.5 text-xs ${q.valid ? "text-ok" : "text-danger"}`}>{q.valid ? `${q.message}: you save ${money(q.discount_cents, q.currency)}` : q.message}</p>}
              <dl className="mt-3 space-y-1 text-sm"><div className="flex justify-between"><dt className="text-muted">{plan.name} plan</dt><dd>{money(plan.price_cents, plan.currency)}</dd></div>
                {q && q.discount_cents > 0 && <div className="pop flex justify-between text-ok"><dt>Promo {promo} (-{q.percent}%)</dt><dd>-{money(q.discount_cents, q.currency)}</dd></div>}
                <div className="flex justify-between border-t border-line pt-1.5 text-base font-bold"><dt>Total to pay</dt><dd className="text-brand">{money(final, plan.currency)}</dd></div></dl></div>
            <SubmitButton className="btn btn-primary w-full py-3" pendingText="Submitting your payment…"><Icon name="check" size={16} />Submit payment</SubmitButton>
            <p className="text-center text-[11px] text-muted">After you submit, an invoice is created and you wait for approval.</p></form>)}</div>}
      </div></div></div>)}
  </>);
}
