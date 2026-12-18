import { NextResponse } from "next/server";
import { verifyStripeSignature, fromStripeAmount } from "@/lib/payments/stripe";
import { adminClient, hasServiceKey } from "@/lib/supabase/admin";
import { pushToAudience } from "@/lib/push";
import { sendEmail, mailHtml } from "@/lib/email";
export const dynamic = "force-dynamic";

/** Stripe webhook. Premium is activated ONLY here, after the signature is verified, never from the browser's return trip.
 *  Each event is processed once (the database remembers event ids) and the amount must match what we expected. */
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret || !hasServiceKey()) return NextResponse.json({ error: "Card payments are not configured." }, { status: 501 });
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"), secret)) return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  let ev: any; try { ev = JSON.parse(raw); } catch { return NextResponse.json({ error: "Bad JSON" }, { status: 400 }); }
  const s = ev?.data?.object ?? {}, paymentId = String(s.client_reference_id ?? s.metadata?.payment_id ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(paymentId)) return NextResponse.json({ ok: true, ignored: true });
  const db = adminClient(); let result = "ignored";
  if ((ev.type === "checkout.session.completed" && s.payment_status === "paid") || ev.type === "checkout.session.async_payment_succeeded") {
    const { data, error } = await db.rpc("confirm_online_payment", { p_payment: paymentId, p_provider: "stripe", p_event_id: String(ev.id), p_provider_ref: String(s.id), p_amount_cents: fromStripeAmount(Number(s.amount_total), String(s.currency)), p_currency: String(s.currency), p_payload: { type: ev.type, session: s.id } });
    if (error) return NextResponse.json({ error: "Could not record the payment" }, { status: 500 });   // Stripe will retry
    result = String(data);
    if (result === "approved") { const { data: p } = await db.from("payments").select("user_id").eq("id", paymentId).maybeSingle();
      if (p) { await pushToAudience("user", p.user_id, { title: "Congratulations! Your plan is approved", body: "Your card payment was received. Premium is now active." }); const u = await db.auth.admin.getUserById(p.user_id); await sendEmail(u.data.user?.email, "Your plan is approved", mailHtml("Congratulations! Your plan is approved", "Your card payment was received and your premium plan is active.")); } }
  } else if (ev.type === "checkout.session.expired" || ev.type === "checkout.session.async_payment_failed") {
    const { data } = await db.rpc("fail_online_payment", { p_payment: paymentId, p_provider: "stripe", p_event_id: String(ev.id), p_reason: ev.type === "checkout.session.expired" ? "Checkout session expired" : "Card payment failed" }); result = String(data);
  }
  return NextResponse.json({ ok: true, result });
}
