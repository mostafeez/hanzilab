"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth/guard";
import { safeTz } from "@/lib/format";
const S = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");
const schema = z.object({ display_name: z.string().trim().max(60), learning_level: z.coerce.number().int().min(1).max(9).optional(), preferred_language: z.enum(["en", "bn", "zh"]), learning_goals: z.string().trim().max(500), bio: z.string().trim().max(500), country: z.string().trim().max(80) });
const back = (m: string, ok = false) => `/student/settings?${ok ? "ok" : "err"}=${encodeURIComponent(m)}`;

export async function saveProfile(f: FormData) {
  const { sb, user } = await requireUser(); const lv = S(f.get("learning_level"));
  const p = schema.safeParse({ display_name: S(f.get("display_name")), learning_level: lv === "" ? undefined : lv, preferred_language: S(f.get("preferred_language")), learning_goals: S(f.get("learning_goals")), bio: S(f.get("bio")), country: S(f.get("country")) });
  if (!p.success) return;
  await sb.from("profiles").update({ display_name: p.data.display_name || null, learning_level: p.data.learning_level ?? null, preferred_language: p.data.preferred_language, learning_goals: p.data.learning_goals || null, bio: p.data.bio || null, country: p.data.country || null }).eq("id", user.id);
  revalidatePath("/", "layout");
}
/** Called quietly after the page already switched theme in the browser. No page refresh, no revalidation: nothing to wait for. */
export async function saveThemePref(theme: string) {
  const { sb, user } = await requireUser(); const t = z.enum(["cream", "light", "dark"]).parse(theme);
  await sb.from("profiles").update({ theme: t }).eq("id", user.id);
}
export async function setTimezone(f: FormData) {
  const { sb, user } = await requireUser(); const tz = safeTz(S(f.get("timezone")));
  await sb.from("profiles").update({ timezone: tz }).eq("id", user.id); revalidatePath("/", "layout");
}
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };
/** Uploads with the signed-in user's own permissions (storage policy: only into their own folder). No service key needed. */
export async function uploadAvatar(f: FormData) {
  const { sb, user } = await requireUser(); const file = f.get("avatar");
  if (!(file instanceof File) || file.size === 0) redirect(back("Choose a picture first."));
  if (file.size > 2 * 1024 * 1024) redirect(back("The picture must be 2 MB or smaller."));
  const ext = TYPES[file.type]; if (!ext) redirect(back("Use a PNG, JPG or WebP picture."));
  const path = `${user.id}/${Date.now()}.${ext}`;
  const { error } = await sb.storage.from("avatars").upload(path, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) redirect(back("Upload failed. Ask the site owner to run the latest database migration (storage policies)."));
  const { data: old } = await sb.from("profiles").select("avatar_url").eq("id", user.id).maybeSingle();
  await sb.from("profiles").update({ avatar_url: sb.storage.from("avatars").getPublicUrl(path).data.publicUrl }).eq("id", user.id);
  const prev = old?.avatar_url?.split("/avatars/")[1]; if (prev && prev.startsWith(user.id + "/")) await sb.storage.from("avatars").remove([prev]);   // tidy up the old picture
  revalidatePath("/", "layout"); redirect(back("Profile picture updated.", true));
}
export async function removeAvatar() { const { sb, user } = await requireUser(); await sb.from("profiles").update({ avatar_url: null }).eq("id", user.id); revalidatePath("/", "layout"); }
export async function changePassword(f: FormData) {
  const { sb } = await requireUser();
  const p = z.string().min(8).max(72).safeParse(f.get("password"));
  if (!p.success) redirect(back("Use a password of 8-72 characters."));
  if (f.get("password") !== f.get("confirm")) redirect(back("The two passwords do not match."));
  const { error } = await sb.auth.updateUser({ password: p.data });
  redirect(error ? back("Could not change the password. Log in again and retry.") : back("Password changed.", true));
}

export async function savePushSubscription(sub: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }, userAgent: string) {
  const { sb, user } = await requireUser(); if (!sub?.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return { ok: false };
  const { error } = await sb.from("push_subscriptions").upsert({ user_id: user.id, endpoint: sub.endpoint.slice(0, 1000), p256dh: sub.keys.p256dh, auth: sub.keys.auth, user_agent: String(userAgent).slice(0, 200) }, { onConflict: "endpoint" });
  return { ok: !error };
}
export async function removePushSubscription(endpoint: string) { const { sb } = await requireUser(); await sb.from("push_subscriptions").delete().eq("endpoint", String(endpoint).slice(0, 1000)); }
