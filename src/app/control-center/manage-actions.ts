"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { revalidatePath, revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth/guard";
import { adminClient, hasServiceKey } from "@/lib/supabase/admin";

const uuid = z.string().uuid();

export async function setChapterStatus(form: FormData) {
  const { sb } = await requirePermission("content.publish");
  const id = uuid.parse(form.get("id")); const status = z.enum(["draft", "published", "archived"]).parse(form.get("status"));
  const { error } = await sb.from("chapters").update({ status, published_at: status === "published" ? new Date().toISOString() : null }).eq("id", id);
  if (!error) await sb.rpc("log_admin_action", { p_action: "chapter.status", p_target_type: "chapter", p_target_id: id, p_details: { status } });
  revalidatePath("/control-center/chapters"); revalidatePath("/"); revalidateTag("public");
}

export async function setChapterAccess(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const id = uuid.parse(form.get("id")); const access = z.enum(["free", "premium"]).parse(form.get("access"));
  const { error } = await sb.from("chapters").update({ access_type: access }).eq("id", id);
  if (!error) await sb.rpc("log_admin_action", { p_action: "chapter.access", p_target_type: "chapter", p_target_id: id, p_details: { access } });
  revalidatePath("/control-center/chapters"); revalidatePath("/"); revalidateTag("public");
}

export async function setAccountStatus(form: FormData) {
  const { sb, user } = await requirePermission("users.write");
  const id = uuid.parse(form.get("id")); const status = z.enum(["active", "suspended"]).parse(form.get("status"));
  if (id === user.id || !hasServiceKey()) return; // cannot suspend yourself; needs the server-only key
  const db = adminClient();
  const { data: roles } = await db.from("user_roles").select("role").eq("user_id", id);
  const targetIsSuper = (roles ?? []).some((r) => r.role === "super_admin");
  const callerIsSuper = (await sb.rpc("has_role", { p_role: "super_admin" })).data === true;
  if (targetIsSuper && !callerIsSuper) return;
  const { error } = await db.from("profiles").update({ status }).eq("id", id);
  if (!error) await sb.rpc("log_admin_action", { p_action: "user.status", p_target_type: "user", p_target_id: id, p_details: { status } });
  revalidatePath("/control-center/users");
}

const SECTIONS = ["learning_objectives", "warm_up", "vocabulary", "texts", "language_points", "exercises", "activities", "summary"];
export async function setSectionOrder(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const id = uuid.parse(form.get("id"));
  const order = String(form.get("order") ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (!order.length || new Set(order).size !== order.length || order.some((o) => !SECTIONS.includes(o))) return;
  const { error } = await sb.from("chapters").update({ section_order: order }).eq("id", id);
  if (!error) await sb.rpc("log_admin_action", { p_action: "chapter.section_order", p_target_type: "chapter", p_target_id: id, p_details: { order } });
  revalidatePath("/control-center/chapters");
}
export async function restoreVersion(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const id = uuid.parse(form.get("id")); const version = z.coerce.number().int().positive().parse(form.get("version"));
  const { data } = await sb.from("chapter_versions").select("payload").eq("chapter_id", id).eq("version", version).maybeSingle();
  if (!data) return;
  await sb.rpc("import_chapter", { p: data.payload, p_publish: false, p_confirm_overwrite: true });   // restores as a new draft version; publish again when ready
  revalidatePath("/control-center/chapters"); revalidateTag("public");
}
export async function assignRole(form: FormData) {
  const { sb, user } = await requirePermission("roles.write");
  const id = uuid.parse(form.get("id")); const role = z.enum(["super_admin", "admin", "content_manager", "support_agent"]).parse(form.get("role"));
  if (id === user.id) return;
  const { error } = await sb.from("user_roles").insert({ user_id: id, role, granted_by: user.id });
  if (!error) await sb.rpc("log_admin_action", { p_action: "role.grant", p_target_type: "user", p_target_id: id, p_details: { role } });
  revalidatePath("/control-center/users");
}
export async function removeRole(form: FormData) {
  const { sb, user } = await requirePermission("roles.write");
  const id = uuid.parse(form.get("id")); const role = z.enum(["super_admin", "admin", "content_manager", "support_agent"]).parse(form.get("role"));
  if (id === user.id) return;
  const { error } = await sb.from("user_roles").delete().eq("user_id", id).eq("role", role);
  if (!error) await sb.rpc("log_admin_action", { p_action: "role.revoke", p_target_type: "user", p_target_id: id, p_details: { role } });
  revalidatePath("/control-center/users");
}

export async function updateUser(form: FormData) {
  const { sb } = await requirePermission("users.write");
  const p = z.object({ id: uuid, display_name: z.string().max(60), country: z.string().max(80), status: z.enum(["active", "suspended"]) }).safeParse({ id: form.get("id"), display_name: String(form.get("display_name") ?? ""), country: String(form.get("country") ?? ""), status: form.get("status") });
  if (!p.success) return;
  await sb.rpc("admin_update_user", { p_user: p.data.id, p_display_name: p.data.display_name, p_status: p.data.status, p_country: p.data.country });
  revalidatePath("/control-center/users"); revalidatePath(`/control-center/users/${p.data.id}`);
}

import { pushToAudience } from "@/lib/push";
const text = (max: number) => z.string().trim().max(max);
export async function updateLesson(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const p = z.object({ id: uuid, number: z.coerce.number().int().min(1).max(999), title_zh: text(200).min(1), title_en: text(300).min(1), description: text(2000), minutes: z.coerce.number().int().min(1).max(1000).optional(), access: z.enum(["free", "premium"]) })
    .safeParse({ id: form.get("id"), number: form.get("number"), title_zh: form.get("title_zh"), title_en: form.get("title_en"), description: String(form.get("description") ?? ""), minutes: form.get("minutes") || undefined, access: form.get("access") });
  if (!p.success) return;
  const { error } = await sb.from("chapters").update({ number: p.data.number, title_zh: p.data.title_zh, title_en: p.data.title_en, description: p.data.description || null, estimated_minutes: p.data.minutes ?? null, access_type: p.data.access }).eq("id", p.data.id);
  if (!error) await sb.rpc("log_admin_action", { p_action: "chapter.update", p_target_type: "chapter", p_target_id: p.data.id, p_details: {} });
  revalidatePath(`/control-center/chapters/${p.data.id}`); revalidatePath("/control-center/chapters"); revalidateTag("public");
}
export async function deleteLesson(form: FormData) {
  const { sb } = await requirePermission("content.publish");
  if (form.get("confirm") !== "on") return;
  const id = uuid.parse(form.get("id"));
  const { error } = await sb.from("chapters").delete().eq("id", id);
  if (!error) await sb.rpc("log_admin_action", { p_action: "chapter.delete", p_target_type: "chapter", p_target_id: id, p_details: {} });
  revalidatePath("/control-center/chapters"); revalidateTag("public");
  redirect("/control-center/chapters");
}
export async function saveVocab(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const p = z.object({ chapter: uuid, id: uuid.optional(), word: text(40).min(1), pinyin: text(100).min(1), meaning_en: text(500).min(1), meaning_bn: text(500), pos: text(40) })
    .safeParse({ chapter: form.get("chapter"), id: form.get("id") || undefined, word: form.get("word"), pinyin: form.get("pinyin"), meaning_en: form.get("meaning_en"), meaning_bn: String(form.get("meaning_bn") ?? ""), pos: String(form.get("pos") ?? "") });
  if (!p.success) return;
  const row = { word: p.data.word, pinyin: p.data.pinyin, meaning_en: p.data.meaning_en, meaning_bn: p.data.meaning_bn || null, part_of_speech: p.data.pos || null };
  if (p.data.id) await sb.from("vocabulary").update(row).eq("id", p.data.id);
  else { const { data: last } = await sb.from("vocabulary").select("sort_order").eq("chapter_id", p.data.chapter).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    await sb.from("vocabulary").insert({ ...row, chapter_id: p.data.chapter, content_key: `v-${crypto.randomUUID().slice(0, 8)}`, sort_order: (last?.sort_order ?? -1) + 1 }); }
  revalidatePath(`/control-center/chapters/${p.data.chapter}`); revalidateTag("public");
}
export async function deleteVocab(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const chapter = uuid.parse(form.get("chapter"));
  await sb.from("vocabulary").delete().eq("id", uuid.parse(form.get("id")));
  revalidatePath(`/control-center/chapters/${chapter}`); revalidateTag("public");
}

export async function saveLine(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const p = z.object({ chapter: uuid, passage: uuid, id: uuid.optional(), speaker: text(40), gender: z.enum(["", "male", "female"]), chinese: text(1000).min(1), pinyin: text(2000), en: text(2000) })
    .safeParse({ chapter: form.get("chapter"), passage: form.get("passage"), id: form.get("id") || undefined, speaker: String(form.get("speaker") ?? ""), gender: String(form.get("gender") ?? ""), chinese: form.get("chinese"), pinyin: String(form.get("pinyin") ?? ""), en: String(form.get("en") ?? "") });
  if (!p.success) return;
  const row = { speaker: p.data.speaker || null, gender: p.data.gender || null, chinese: p.data.chinese, pinyin: p.data.pinyin || null, translation_en: p.data.en || null };
  if (p.data.id) await sb.from("passage_lines").update(row).eq("id", p.data.id);
  else { const { data: last } = await sb.from("passage_lines").select("sort_order").eq("passage_id", p.data.passage).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    await sb.from("passage_lines").insert({ ...row, passage_id: p.data.passage, content_key: `l-${crypto.randomUUID().slice(0, 8)}`, sort_order: (last?.sort_order ?? -1) + 1 }); }
  revalidatePath(`/control-center/chapters/${p.data.chapter}`);
}
export async function deleteLine(form: FormData) {
  const { sb } = await requirePermission("content.write"); const chapter = uuid.parse(form.get("chapter"));
  await sb.from("passage_lines").delete().eq("id", uuid.parse(form.get("id"))); revalidatePath(`/control-center/chapters/${chapter}`);
}
export async function saveGrammar(form: FormData) {
  const { sb } = await requirePermission("content.write");
  const p = z.object({ chapter: uuid, id: uuid.optional(), title: text(200).min(1), structure: text(500), explanation: text(5000) })
    .safeParse({ chapter: form.get("chapter"), id: form.get("id") || undefined, title: form.get("title"), structure: String(form.get("structure") ?? ""), explanation: String(form.get("explanation") ?? "") });
  if (!p.success) return;
  const row = { title: p.data.title, structure: p.data.structure || null, explanation_en: p.data.explanation || null };
  if (p.data.id) await sb.from("language_points").update(row).eq("id", p.data.id);
  else { const { data: last } = await sb.from("language_points").select("sort_order").eq("chapter_id", p.data.chapter).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    await sb.from("language_points").insert({ ...row, chapter_id: p.data.chapter, content_key: `g-${crypto.randomUUID().slice(0, 8)}`, sort_order: (last?.sort_order ?? -1) + 1 }); }
  revalidatePath(`/control-center/chapters/${p.data.chapter}`);
}
export async function deleteGrammar(form: FormData) {
  const { sb } = await requirePermission("content.write"); const chapter = uuid.parse(form.get("chapter"));
  await sb.from("language_points").delete().eq("id", uuid.parse(form.get("id"))); revalidatePath(`/control-center/chapters/${chapter}`);
}
export async function deleteExercise(form: FormData) {
  const { sb } = await requirePermission("content.write"); const chapter = uuid.parse(form.get("chapter"));
  await sb.from("exercises").delete().eq("id", uuid.parse(form.get("id"))); revalidatePath(`/control-center/chapters/${chapter}`); revalidateTag("public");
}

const S = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const userPath = (id: string) => `/control-center/users/${id}`;
export async function grantPremium(form: FormData) {
  const { sb } = await requirePermission("payments.write"); const id = uuid.parse(form.get("id")); const d = S(form.get("days"));
  await sb.rpc("admin_grant_premium", { p_user: id, p_days: d === "none" ? null : z.coerce.number().int().min(1).max(3650).parse(d) });
  revalidatePath(userPath(id)); revalidatePath("/control-center/subscriptions");
}
export async function extendSubscription(form: FormData) {
  const { sb } = await requirePermission("payments.write"); const id = uuid.parse(form.get("user"));
  await sb.rpc("admin_extend_subscription", { p_ent: uuid.parse(form.get("ent")), p_days: z.coerce.number().int().min(1).max(3650).parse(form.get("days")) });
  revalidatePath(userPath(id)); revalidatePath("/control-center/subscriptions");
}
export async function revokeSubscription(form: FormData) {
  const { sb } = await requirePermission("payments.write"); const id = uuid.parse(form.get("user"));
  await sb.rpc("admin_revoke_subscription", { p_ent: uuid.parse(form.get("ent")) });
  revalidatePath(userPath(id)); revalidatePath("/control-center/subscriptions");
}
export async function notifyUser(form: FormData) {
  const { sb } = await requirePermission("notifications.write"); const id = uuid.parse(form.get("id"));
  if (S(form.get("title")).trim()) await sb.rpc("send_notification", { p_audience: "user", p_title: S(form.get("title")), p_body: S(form.get("body")), p_user: id });
  if (S(form.get("title")).trim()) await pushToAudience("user", id, { title: S(form.get("title")), body: S(form.get("body")) });
  revalidatePath(userPath(id));
}
export async function sendResetEmail(form: FormData) {
  await requirePermission("users.write"); const { createClient } = await import("@/lib/supabase/server");
  const email = z.string().email().parse(form.get("email"));
  await createClient().auth.resetPasswordForEmail(email, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/auth/callback?next=/reset-password` });
}
export async function deleteUser(form: FormData) {
  const { sb, user } = await requirePermission("roles.write");   // super admin only
  const id = uuid.parse(form.get("id")); if (id === user.id || S(form.get("confirm")) !== "DELETE" || !hasServiceKey()) return;
  await sb.rpc("log_admin_action", { p_action: "user.delete", p_target_type: "user", p_target_id: id, p_details: {} });
  await adminClient().auth.admin.deleteUser(id);
  revalidatePath("/control-center/users"); redirect("/control-center/users");
}
export async function markPaymentSeen(id: string) { const { sb } = await requirePermission("payments.read"); await sb.rpc("mark_payment_seen", { p_id: uuid.parse(id) }); revalidatePath("/control-center", "layout"); }

export async function saveExercise(form: FormData) {
  const { sb } = await requirePermission("content.write"); const chapter = uuid.parse(form.get("chapter")); const id = S(form.get("id"));
  const back = (m: string): never => redirect(`/control-center/chapters/${chapter}?err=${encodeURIComponent(m)}`);
  const type = z.enum(["multiple_choice", "true_false", "fill_blank"]).parse(S(form.get("type"))), question = S(form.get("question")).trim().slice(0, 2000), answer = S(form.get("answer")).trim().slice(0, 500);
  const explanation = S(form.get("explanation")).trim().slice(0, 2000), points = Math.min(100, Math.max(1, parseInt(S(form.get("points")) || "1", 10) || 1));
  const options = type === "true_false" ? ["True", "False"] : type === "multiple_choice" ? S(form.get("options")).split("\n").map((x) => x.trim()).filter(Boolean).slice(0, 8) : [];
  if (!question || !answer) back("Write the question and the correct answer.");
  if (type === "multiple_choice" && (options.length < 2 || !options.includes(answer))) back("A multiple choice question needs 2 or more options (one per line), and the correct answer must match one of them exactly.");
  if (type === "true_false" && !options.includes(answer)) back("For true/false the answer must be True or False.");
  let exId = id;
  if (id) await sb.from("exercises").update({ type, question, options, points }).eq("id", uuid.parse(id));
  else { const { data: last } = await sb.from("exercises").select("sort_order").eq("chapter_id", chapter).order("sort_order", { ascending: false }).limit(1).maybeSingle();
    const { data: ins } = await sb.from("exercises").insert({ chapter_id: chapter, content_key: `x-${crypto.randomUUID().slice(0, 8)}`, type, question, options, points, sort_order: (last?.sort_order ?? -1) + 1 }).select("id").single(); exId = ins?.id ?? ""; }
  if (exId) await sb.from("exercise_keys").upsert({ exercise_id: exId, correct_answer: answer, explanation: explanation || null });
  revalidatePath(`/control-center/chapters/${chapter}`); revalidateTag("public"); back("Exercise saved.");
}
