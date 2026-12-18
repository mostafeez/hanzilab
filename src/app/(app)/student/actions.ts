"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireUser } from "@/lib/auth/guard";
import { rateLimit } from "@/lib/rate-limit";
import { cardEnabled, createCheckoutSession } from "@/lib/payments/stripe";
import { requestOrigin } from "@/lib/origin";
const S = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const uuid = z.string().uuid();

export async function markAllRead() {
  const { sb } = await requireUser();
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).is("read_at", null);
  revalidatePath("/student/notifications"); revalidatePath("/", "layout");
}
export async function openConversation(f: FormData) {
  const { sb, user } = await requireUser();
  if (!rateLimit(`support:${user.id}`, 5, 600_000)) redirect("/student/support?msg=Please+wait+before+opening+another+conversation");
  const subject = S(f.get("subject")).trim(), body = S(f.get("body")).trim();
  if (!subject || !body) redirect("/student/support");
  const { data, error } = await sb.rpc("open_conversation", { p_subject: subject.slice(0, 200), p_body: body.slice(0, 4000) });
  redirect(error ? "/student/support?msg=Could+not+send" : `/student/support/${data}`);
}
export async function sendMessage(f: FormData) {
  const { sb, user } = await requireUser(); const id = uuid.parse(f.get("id"));
  if (!rateLimit(`msg:${user.id}`, 20, 60_000)) return;
  if (S(f.get("body")).trim()) await sb.rpc("send_support_message", { p_conv: id, p_body: S(f.get("body")).slice(0, 4000) });
  revalidatePath(`/student/support/${id}`);
}
const PROOF: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "application/pdf": "pdf" };
/** Live price for the promo field. The final amount is always recomputed by the database when the payment is submitted. */
export async function quotePromo(planId: string, code: string) {
  const { sb, user } = await requireUser();
  if (!uuid.safeParse(planId).success || !rateLimit(`promo:${user.id}`, 40, 60_000)) return { error: "Too many tries. Please wait a moment." };
  const { data, error } = await sb.rpc("quote_payment", { p_plan: planId, p_promo: code.slice(0, 30) });
  return error ? { error: "Could not check the code." } : (data as { valid: boolean; message: string | null; price_cents: number; discount_cents: number; final_cents: number; percent: number; currency: string });
}
export async function submitPayment(f: FormData) {
  const { sb, user } = await requireUser();
  const plan = uuid.safeParse(f.get("plan")), method = uuid.safeParse(f.get("method"));
  const back = (m: string): never => redirect(`/student/upgrade?err=${encodeURIComponent(m)}${plan.success ? `&plan=${plan.data}` : ""}${method.success ? `&method=${method.data}` : ""}`);
  if (!plan.success || !method.success) back("Choose a plan and a payment method first.");
  if (!rateLimit(`pay:${user.id}`, 6, 600_000)) back("Too many submissions. Please wait a few minutes.");
  const ref = S(f.get("reference")).trim(), note = S(f.get("note")).trim(), promo = S(f.get("promo")).trim().toUpperCase();
  if (ref.length < 4) back("Enter the transaction ID or reference (at least 4 characters).");
  const file = f.get("proof");
  if (!(file instanceof File) || file.size === 0) back("Please attach your payment proof (a screenshot, photo or PDF).");
  const proof = file as File, ext = PROOF[proof.type];
  if (!ext) back("The proof must be a PNG, JPG, WebP or PDF file.");
  if (proof.size > 5 * 1024 * 1024) back("The proof file must be 5 MB or smaller.");
  const { data: m } = await sb.from("payment_methods").select("fields").eq("id", method.data!).maybeSingle();
  if (!m) back("That payment method is not available.");
  const details: Record<string, string> = {};
  for (const fl of ((m!.fields ?? []) as { key: string; label: string; required?: boolean }[])) { const v = S(f.get(`f_${fl.key}`)).trim().slice(0, 120); if (fl.required && !v) back(`Please fill in: ${fl.label}.`); if (v) details[fl.key] = v; }
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const up = await sb.storage.from("payment-proofs").upload(path, proof, { contentType: proof.type });
  if (up.error) back("Could not upload the proof. Please try again.");
  const { data: id, error } = await sb.rpc("submit_payment", { p_plan: plan.data, p_method: method.data, p_reference: ref, p_details: details, p_note: note.slice(0, 500), p_proof: path, p_promo: promo || null });
  if (error) { await sb.storage.from("payment-proofs").remove([path]); back(error.code === "23505" ? "That transaction ID was already submitted." : error.code === "P0003" ? "That promo code is no longer valid. Remove it and try again." : error.code === "P0001" ? "Premium is currently turned off. Everything is free." : "Could not submit the payment. Please check the form."); }
  revalidatePath("/student/upgrade"); revalidatePath("/", "layout");
  const { sendEmail, mailHtml } = await import("@/lib/email"); await sendEmail(user.email, "Your request has been submitted", mailHtml("Your request has been submitted", "Please wait for approval. We will notify you as soon as your plan is approved. You can download your invoice from the Premium page."));
  redirect(`/student/invoice/${id}?new=1`);
}
export async function startExam(f: FormData) {
  const { sb } = await requireUser();
  const { data, error } = await sb.rpc("start_exam", { p_exam: uuid.parse(f.get("exam")) });
  redirect(error ? "/student/exams?msg=You+cannot+start+this+exam" : `/student/exams/${data}`);
}
export async function saveExamAnswers(attempt: string, answers: Record<string, string>) {
  const { sb } = await requireUser(); await sb.rpc("save_exam_answers", { p_attempt: uuid.parse(attempt), p_answers: answers });
}
export async function submitExam(attempt: string, answers: Record<string, string>) {
  const { sb } = await requireUser();
  const { data, error } = await sb.rpc("submit_exam", { p_attempt: uuid.parse(attempt), p_answers: answers });
  return error ? { error: "Could not submit. It may already be submitted." } : (data as { score: number; total: number; passed: boolean; late: boolean; review: { id: string; prompt: string; your_answer: string | null; correct_answer: string; correct: boolean; explanation: string | null }[] });
}
export async function downloadResource(f: FormData) {
  const { sb } = await requireUser();
  const { data: r } = await sb.from("resources").select("storage_path, allow_download").eq("id", uuid.parse(f.get("id"))).maybeSingle();   // RLS decides who may see it
  if (!r || !r.allow_download) redirect("/student/resources?msg=Download+unavailable");
  const { data } = await sb.storage.from("resources").createSignedUrl(r.storage_path, 60);
  redirect(data?.signedUrl ?? "/student/resources?msg=Download+unavailable");
}

export async function markRead(f: FormData) {
  const { sb } = await requireUser();
  await sb.from("notifications").update({ read_at: new Date().toISOString() }).eq("id", uuid.parse(f.get("id"))).is("read_at", null);
  revalidatePath("/student/notifications"); revalidatePath("/", "layout");
}

/** Card payment: create the pending payment (amount from the database), open Stripe's hosted page. Premium is activated later by the verified webhook. */
export async function startCardPayment(f: FormData) {
  const { sb, user } = await requireUser(); const plan = uuid.safeParse(f.get("plan")); const promo = S(f.get("promo")).trim().toUpperCase();
  const back = (m: string): never => redirect(`/student/upgrade?err=${encodeURIComponent(m)}${plan.success ? `&plan=${plan.data}` : ""}`);
  if (!plan.success) back("Choose a plan first."); if (!cardEnabled()) back("Card payments are not available yet.");
  if (!rateLimit(`card:${user.id}`, 6, 600_000)) back("Too many tries. Please wait a few minutes.");
  const { data, error } = await sb.rpc("create_online_payment", { p_plan: plan.data, p_promo: promo || null, p_provider: "stripe" });
  if (error || !data) back(error?.code === "P0003" ? "That promo code is no longer valid. Remove it and try again." : error?.code === "P0001" ? "Premium is currently turned off. Everything is free." : "Could not start the card payment.");
  const origin = requestOrigin(headers()); let url: string | null = null;
  try { const sess = await createCheckoutSession({ paymentId: data.id, amountCents: data.amount_cents, currency: data.currency, planName: data.plan_name, email: user.email, successUrl: `${origin}/student/invoice/${data.id}?paid=1`, cancelUrl: `${origin}/student/upgrade?err=${encodeURIComponent("The card payment was cancelled.")}&plan=${plan.data}` });
    await sb.rpc("attach_provider_session", { p_payment: data.id, p_ref: sess.id }); url = sess.url; } catch { url = null; }
  if (!url) back("The card provider could not start the payment. Please try again.");
  redirect(url!);
}
