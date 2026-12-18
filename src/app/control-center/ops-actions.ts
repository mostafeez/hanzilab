"use server";
import { z } from "zod";
import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth/guard";
import { adminClient, hasServiceKey } from "@/lib/supabase/admin";
import { parseExamJson } from "@/lib/validation/exam";
import { pushConfigured, pushToAudience } from "@/lib/push";

const S = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const dt = (v: string) => (v ? new Date(v).toISOString() : null);

export async function saveAnnouncement(f: FormData) {
  const { sb, user } = await requirePermission("announcements.write");
  const p = z.object({ title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(5000), audience: z.enum(["all", "free", "premium"]) })
    .safeParse({ title: S(f.get("title")), body: S(f.get("body")), audience: S(f.get("audience")) });
  if (!p.success) return;
  await sb.from("announcements").insert({ ...p.data, is_published: f.get("publish") === "on", publish_at: dt(S(f.get("publish_at"))) ?? new Date().toISOString(), expires_at: dt(S(f.get("expires_at"))), created_by: user.id });
  revalidatePath("/control-center/announcements"); revalidatePath("/"); revalidateTag("public");
}
export async function deleteAnnouncement(f: FormData) {
  const { sb } = await requirePermission("announcements.write");
  await sb.from("announcements").delete().eq("id", z.string().uuid().parse(f.get("id")));
  revalidatePath("/control-center/announcements"); revalidatePath("/"); revalidateTag("public");
}
export async function sendNotification(f: FormData) {
  const { sb } = await requirePermission("notifications.write");
  const target = S(f.get("user")).trim(); const mode = S(f.get("audience"));
  const back = (m: string): never => redirect(`/control-center/notifications?msg=${encodeURIComponent(m)}`);
  let audience = z.enum(["all", "free", "premium", "user"]).catch("all").parse(mode), user: string | null = null;
  if (audience === "user") {
    if (!target) back("Enter a user ID, email or name.");
    if (z.string().uuid().safeParse(target).success) user = target;
    else {
      const { data } = await sb.rpc("admin_list_users", { p_q: target, p_limit: 5 }); const list = (data ?? []) as any[];
      const exact = list.filter((u) => u.email?.toLowerCase() === target.toLowerCase() || `hl-${String(u.student_no).padStart(5, "0")}` === target.toLowerCase());
      const pick = list.length === 1 ? list[0] : exact.length === 1 ? exact[0] : null;
      if (!pick) back(list.length ? "More than one user matches. Use the exact email or user ID (HL-000001)." : "No user found.");
      user = pick.id;
    }
  }
  const { data: n, error } = await sb.rpc("send_notification", { p_audience: audience, p_title: S(f.get("title")), p_body: S(f.get("body")), p_user: user });
  if (!error) await pushToAudience(audience as "all" | "free" | "premium" | "user", user, { title: S(f.get("title")), body: S(f.get("body")) });   // also as a push to subscribed devices
  back(error ? "Could not send. Check the title and your permission." : `Sent to ${n} user${n === 1 ? "" : "s"}.`);
}
const planSchema = z.object({ name: z.string().trim().min(1).max(80), price: z.coerce.number().min(0).max(1_000_000), currency: z.string().trim().length(3), days: z.coerce.number().int().min(1).max(3650).optional(), description: z.string().trim().max(300), features: z.string().max(1500), badge: z.string().trim().max(30), sort: z.coerce.number().int().min(0).max(999) });
const parsePlan = (f: FormData) => planSchema.safeParse({ name: S(f.get("name")), price: S(f.get("price")), currency: S(f.get("currency")).toUpperCase(), days: S(f.get("days")) || undefined, description: S(f.get("description")), features: S(f.get("features")), badge: S(f.get("badge")), sort: S(f.get("sort")) || 0 });
const planRow = (d: z.infer<typeof planSchema>, f: FormData) => ({ name: d.name, price_cents: Math.round(d.price * 100), currency: d.currency, duration_days: d.days ?? null, description: d.description || null, features: d.features.split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8), badge: d.badge || null, sort_order: d.sort, grants_all_premium: f.get("premium") === "on" });
export async function savePlan(f: FormData) {
  const { sb } = await requirePermission("settings.write"); const p = parsePlan(f); const code = S(f.get("code")).trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40);
  if (!p.success || code.length < 2) return;
  await sb.from("subscription_plans").insert({ code, ...planRow(p.data, f) }); revalidatePath("/control-center/plans"); revalidatePath("/student/upgrade");
}
export async function updatePlan(f: FormData) {
  const { sb } = await requirePermission("settings.write"); const p = parsePlan(f); if (!p.success) return;
  await sb.from("subscription_plans").update(planRow(p.data, f)).eq("id", z.string().uuid().parse(f.get("id"))); revalidatePath("/control-center/plans"); revalidatePath("/student/upgrade");
}
export async function togglePlan(f: FormData) {
  const { sb } = await requirePermission("settings.write");
  await sb.from("subscription_plans").update({ is_active: S(f.get("active")) === "true" }).eq("id", z.string().uuid().parse(f.get("id")));
  revalidatePath("/control-center/plans"); revalidatePath("/student/upgrade");
}
export async function deletePlan(f: FormData) {
  const { sb } = await requirePermission("settings.write");
  await sb.from("subscription_plans").delete().eq("id", z.string().uuid().parse(f.get("id")));   // refused by the database if payments use it
  revalidatePath("/control-center/plans"); revalidatePath("/student/upgrade");
}
export async function reviewPayment(f: FormData) {
  const { sb } = await requirePermission("payments.write"); const id = z.string().uuid().parse(f.get("id")); const action = z.enum(["approve", "reject", "refund"]).parse(S(f.get("action")));
  const note = S(f.get("note")).trim();
  if (action === "reject" && !note) redirect(`/control-center/payments/${id}?err=${encodeURIComponent("Please write the reason for rejecting, so the student knows what to fix.")}`);
  const { error } = await sb.rpc("review_payment", { p_payment: id, p_action: action, p_note: note || null });
  revalidatePath("/control-center", "layout"); revalidatePath("/student/upgrade");
  if (!error && (process.env.RESEND_API_KEY || pushConfigured())) { const { data: d } = await sb.rpc("admin_payment_detail", { p_id: id }); const { sendEmail, mailHtml } = await import("@/lib/email");
    const t = action === "approve" ? ["Congratulations! Your plan is approved", `Your ${d?.plan?.name} plan is active. Open HanziLab to start learning.`] : action === "reject" ? ["Payment not approved", `We could not approve your payment.${note ? " Reason: " + note : ""} You can submit a new payment from the Premium page.`] : ["Payment refunded", `Your ${d?.plan?.name} payment was refunded.`]; await sendEmail(d?.user?.email, t[0], mailHtml(t[0], t[1])); if (d?.user?.id) await pushToAudience("user", d.user.id, { title: t[0], body: t[1], url: "/student/notifications" }); }
  redirect(`/control-center/payments/${id}?${error ? "err=" + encodeURIComponent("That could not be done. It may already have been reviewed.") : "ok=" + encodeURIComponent(action === "approve" ? "Approved. The student was notified and premium is active." : action === "reject" ? "Rejected. The student was notified with your reason." : "Refunded. The student was notified.")}`);
}
export async function staffReply(f: FormData) {
  const { sb } = await requirePermission("support.write"); const id = z.string().uuid().parse(f.get("id"));
  if (S(f.get("body")).trim()) await sb.rpc("send_support_message", { p_conv: id, p_body: S(f.get("body")) });
  { const { data: c } = await sb.from("support_conversations").select("user_id").eq("id", id).maybeSingle(); if (c) await pushToAudience("user", c.user_id, { title: "New reply from support", body: S(f.get("body")).slice(0, 120), url: `/student/support/${id}` }); }
  revalidatePath(`/control-center/support/${id}`);
}
export async function setConversationStatus(f: FormData) {
  const { sb } = await requirePermission("support.write"); const id = z.string().uuid().parse(f.get("id"));
  await sb.rpc("set_conversation_status", { p_conv: id, p_status: z.enum(["open", "pending", "resolved"]).parse(S(f.get("status"))) });
  revalidatePath("/control-center/support"); revalidatePath(`/control-center/support/${id}`);
}
export async function saveSettings(f: FormData) {
  const { sb, user } = await requirePermission("settings.write"); const t = (k: string, max: number) => S(f.get(k)).slice(0, max);
  const rows: { key: string; value: any; is_public: boolean; updated_by: string }[] = [
    ["site_name", 80], ["hero_title", 160], ["hero_subtitle", 400], ["contact_email", 120], ["seo_title", 70], ["seo_description", 170],
  ].map(([k, m]) => ({ key: k as string, value: t(k as string, m as number), is_public: true, updated_by: user.id }));
  rows.push({ key: "maintenance_mode", value: f.get("maintenance_mode") === "on", is_public: true, updated_by: user.id });
  rows.push({ key: "premium_enabled", value: f.get("premium_enabled") === "on", is_public: true, updated_by: user.id });   // off = everything is free
  await sb.from("platform_settings").upsert(rows);
  await sb.rpc("log_admin_action", { p_action: "settings.update", p_target_type: "settings", p_target_id: "site", p_details: { premium_enabled: f.get("premium_enabled") === "on" } });
  revalidatePath("/", "layout"); revalidateTag("public");
  redirect("/control-center/settings?ok=Settings+saved");
}
export async function importExam(raw: string, publish: boolean): Promise<{ ok: boolean; message: string; errors?: { path: string; message: string }[] }> {
  const { sb } = await requirePermission("content.write");
  const r = parseExamJson(raw); if (!r.ok) return { ok: false, message: "Validation failed.", errors: r.errors };
  const { data, error } = await sb.rpc("import_exam", { p: r.data, p_publish: publish });
  if (error) return { ok: false, message: error.code === "42501" ? "You do not have permission." : "Import failed. Nothing was changed." };
  revalidatePath("/control-center/exams");
  return { ok: true, message: `Imported ${data.questions} questions as ${publish ? "published" : "draft"}.` };
}

const MIME = new Set(["application/pdf", "audio/mpeg", "audio/wav", "audio/x-wav", "image/png", "image/jpeg", "image/webp"]);
export async function uploadResource(f: FormData) {
  const { sb, user } = await requirePermission("resources.write");
  const file = f.get("file"); const title = S(f.get("title")).trim().slice(0, 200);
  if (!(file instanceof File) || !title) return;
  if (file.size === 0 || file.size > 20 * 1024 * 1024 || !MIME.has(file.type)) return;     // 20 MB; PDF, MP3, WAV, PNG, JPG, WebP only
  const ext = file.name.split(".").pop()?.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
  const path = `${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from("resources").upload(path, file, { contentType: file.type });
  if (error) return;
  await sb.from("resources").insert({ title, description: S(f.get("description")).slice(0, 1000) || null, storage_path: path, mime_type: file.type, size_bytes: file.size,
    access_type: S(f.get("access")) === "free" ? "free" : "premium", is_published: f.get("publish") === "on", created_by: user.id });
  revalidatePath("/control-center/resources");
}
export async function toggleResource(f: FormData) {
  const { sb } = await requirePermission("resources.write");
  await sb.from("resources").update({ is_published: S(f.get("publish")) === "true" }).eq("id", z.string().uuid().parse(f.get("id")));
  revalidatePath("/control-center/resources");
}

// ───────── Payment methods and promo codes ─────────
const IMG: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };   // no SVG: a public SVG file could carry scripts
const parseFields = (t: string) => t.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 6).map((l) => { const [k, label, req] = l.split("|").map((x) => x.trim()); const key = (k ?? "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 30);
  return key && label ? { key, label: label.slice(0, 60), required: /^(r|req|required|yes|true|\*)$/i.test(req ?? "") } : null; }).filter(Boolean);
export async function saveMethod(f: FormData) {
  const { sb } = await requirePermission("payments.write"); const id = S(f.get("id")); const back = (m: string, ok = false): never => redirect(`/control-center/payment-methods?${ok ? "ok" : "err"}=${encodeURIComponent(m)}`);
  const name = S(f.get("name")).trim().slice(0, 60); if (!name) back("Give the method a name.");
  const row: Record<string, unknown> = { name, brand: S(f.get("brand")).slice(0, 20) || "generic", account_label: S(f.get("account_label")).slice(0, 60) || null, account_value: S(f.get("account_value")).slice(0, 200) || null, instructions: S(f.get("instructions")).slice(0, 2000) || null,
    fields: parseFields(S(f.get("fields"))), sort_order: Math.min(999, Math.max(0, parseInt(S(f.get("sort")) || "0", 10) || 0)), is_active: f.get("active") === "on" };
  for (const [field, col, folder] of [["logo", "logo_path", "logos"], ["qr", "qr_path", "qr"]] as const) {
    const file = f.get(field);
    if (f.get(`remove_${field}`) === "on") row[col] = null;
    if (file instanceof File && file.size > 0) { const ext = IMG[file.type]; if (!ext || file.size > 1024 * 1024) back("Pictures must be PNG, JPG or WebP, up to 1 MB.");
      const path = `${folder}/${crypto.randomUUID()}.${ext}`; const up = await sb.storage.from("payment-assets").upload(path, file, { contentType: file.type }); if (up.error) back("Could not upload the picture. Run the latest database migration (storage rules)."); row[col] = path; }
  }
  if (id) { await sb.from("payment_methods").update(row).eq("id", z.string().uuid().parse(id)); }
  else { const code = S(f.get("code")).trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 40); if (code.length < 2) back("Enter a short code (letters), e.g. bkash.");
    const { error } = await sb.from("payment_methods").insert({ code, ...row }); if (error) back(error.code === "23505" ? "That code is already used." : "Could not add the method."); }
  revalidatePath("/control-center/payment-methods"); revalidatePath("/student/upgrade"); back("Saved.", true);
}
export async function deleteMethod(f: FormData) { const { sb } = await requirePermission("payments.write"); await sb.from("payment_methods").delete().eq("id", z.string().uuid().parse(f.get("id"))); revalidatePath("/control-center/payment-methods"); revalidatePath("/student/upgrade"); }
const randomCode = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("");
export async function createPromo(f: FormData) {
  const { sb } = await requirePermission("payments.write"); const back = (m: string, ok = false): never => redirect(`/control-center/promo-codes?${ok ? "ok" : "err"}=${encodeURIComponent(m)}`);
  const code = (S(f.get("code")).trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "") || randomCode()).slice(0, 30); const percent = parseInt(S(f.get("percent")), 10);
  if (code.length < 3 || !(percent >= 1 && percent <= 100)) back("Enter a code (3+ letters) and a discount between 1 and 100%.");
  const max = parseInt(S(f.get("max_uses")), 10), exp = S(f.get("expires_at")), plan = S(f.get("plan"));
  const { error } = await sb.from("promo_codes").insert({ code, percent, max_uses: Number.isFinite(max) && max > 0 ? max : null, expires_at: exp ? new Date(exp + "T23:59:59Z").toISOString() : null, plan_id: plan ? z.string().uuid().parse(plan) : null, note: S(f.get("note")).slice(0, 200) || null });
  if (error) back(error.code === "23505" ? "That code already exists." : "Could not create the code.");
  revalidatePath("/control-center/promo-codes"); back(`Code ${code} created: ${percent}% off.`, true);
}
export async function togglePromo(f: FormData) { const { sb } = await requirePermission("payments.write"); await sb.from("promo_codes").update({ is_active: S(f.get("active")) === "true" }).eq("id", z.string().uuid().parse(f.get("id"))); revalidatePath("/control-center/promo-codes"); }
export async function deletePromo(f: FormData) { const { sb } = await requirePermission("payments.write"); await sb.from("promo_codes").delete().eq("id", z.string().uuid().parse(f.get("id"))); revalidatePath("/control-center/promo-codes"); }
