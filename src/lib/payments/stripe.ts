import { createHmac, timingSafeEqual } from "node:crypto";
/** Stripe Checkout without the SDK: create a hosted payment page, and verify webhook signatures. */
const ZERO_DECIMAL = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);
export const cardEnabled = () => Boolean(process.env.STRIPE_SECRET_KEY);
/** Our amounts are in hundredths; Stripe wants the currency's own smallest unit. */
export const toStripeAmount = (cents: number, cur: string) => (ZERO_DECIMAL.has(cur.toLowerCase()) ? Math.round(cents / 100) : cents);
export const fromStripeAmount = (amount: number, cur: string) => (ZERO_DECIMAL.has(cur.toLowerCase()) ? amount * 100 : amount);

export async function createCheckoutSession(o: { paymentId: string; amountCents: number; currency: string; planName: string; email?: string; successUrl: string; cancelUrl: string }): Promise<{ id: string; url: string }> {
  const key = process.env.STRIPE_SECRET_KEY; if (!key) throw new Error("Card payments are not configured");
  const f = new URLSearchParams({ mode: "payment", success_url: o.successUrl, cancel_url: o.cancelUrl, client_reference_id: o.paymentId, "metadata[payment_id]": o.paymentId, "payment_intent_data[metadata][payment_id]": o.paymentId,
    "line_items[0][quantity]": "1", "line_items[0][price_data][currency]": o.currency.toLowerCase(), "line_items[0][price_data][unit_amount]": String(toStripeAmount(o.amountCents, o.currency)), "line_items[0][price_data][product_data][name]": `HanziLab ${o.planName} plan` });
  if (o.email) f.set("customer_email", o.email);
  const r = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded", "Idempotency-Key": `hl-${o.paymentId}` }, body: f, signal: AbortSignal.timeout(15000) });
  const j = await r.json(); if (!r.ok || !j.url) throw new Error(j?.error?.message ?? "Stripe could not start the payment");
  return { id: j.id, url: j.url };
}

/** Checks the `Stripe-Signature` header: HMAC-SHA256 of "<timestamp>.<raw body>" with the webhook secret, within a 5 minute window. */
export function verifyStripeSignature(rawBody: string, header: string | null, secret: string, nowSec = Math.floor(Date.now() / 1000), toleranceSec = 300): boolean {
  if (!header || !secret) return false;
  const parts = header.split(",").map((p) => p.trim().split("=")); const t = parts.find((p) => p[0] === "t")?.[1]; const sigs = parts.filter((p) => p[0] === "v1").map((p) => p[1]);
  if (!t || !sigs.length || !/^\d+$/.test(t) || Math.abs(nowSec - Number(t)) > toleranceSec) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${rawBody}`).digest("hex");
  return sigs.some((s) => { try { const a = Buffer.from(s, "hex"), b = Buffer.from(expected, "hex"); return a.length === b.length && timingSafeEqual(a, b); } catch { return false; } });
}
