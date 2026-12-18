import { unstable_cache } from "next/cache";
import { createClient as anon } from "@supabase/supabase-js";
export type Settings = { site_name: string; hero_title: string; hero_subtitle: string; maintenance_mode: boolean; premium_enabled: boolean; seo_title: string; seo_description: string; payment_instructions: string; contact_email: string };
const D: Settings = { site_name: "HanziLab", hero_title: "Master Chinese, one lesson at a time.", hero_subtitle: "Interactive lessons, practical vocabulary, real dialogues and checked practice in one calm, structured place.", maintenance_mode: false, premium_enabled: true,
  seo_title: "HanziLab - Learn Chinese Smarter | HSK 3.0 Lessons, Vocabulary and Practice", seo_description: "Learn Chinese online with interactive HSK 3.0 lessons: vocabulary with pinyin and audio, chat-style dialogues, grammar, practice exercises and mock exams.", payment_instructions: "", contact_email: "" };
const configured = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
const db = () => anon(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, { auth: { persistSession: false } });

/** Public data is cached for 60 s (cookie-free client), so most page views skip the database entirely. Admin changes clear it with revalidateTag("public"). */
const loadSettings = unstable_cache(async () => (await db().from("platform_settings").select("key, value").eq("is_public", true)).data ?? [], ["public-settings"], { revalidate: 60, tags: ["public"] });
const HOME_COLS = "content_key, number, title_zh, title_en, description, access_type, estimated_minutes, word_count, passage_count, exercise_count, updated_at";
export const loadPublicHome = unstable_cache(async () => {
  if (!configured()) return { chapters: [] as any[], notices: [] as any[], error: false };
  const [c, a] = await Promise.all([
    db().from("chapters").select(HOME_COLS).eq("status", "published").order("number"),
    db().from("announcements").select("id, title, body").eq("audience", "all").eq("is_published", true).lte("publish_at", new Date().toISOString()).order("publish_at", { ascending: false }).limit(3),
  ]);
  return { chapters: c.data ?? [], notices: a.data ?? [], error: Boolean(c.error) };
}, ["public-home"], { revalidate: 60, tags: ["public"] });
/** One public lesson overview (for the indexable /courses/[key] page). Premium lessons expose only titles and counts. */
export const loadPublicLesson = unstable_cache(async (key: string) => {
  if (!configured()) return null;
  const sb = db(); const { data: c } = await sb.from("chapters").select(HOME_COLS + ", id").eq("content_key", key).eq("status", "published").maybeSingle();
  if (!c) return null;
  const { data: g } = await sb.from("language_points").select("title, structure").eq("chapter_id", (c as any).id).eq("is_active", true).order("sort_order");
  return { lesson: c as any, grammar: g ?? [] };
}, ["public-lesson"], { revalidate: 300, tags: ["public"] });

export async function getSettings(): Promise<Settings> {
  if (!configured()) return D;
  const s: any = { ...D };
  try { (await loadSettings()).forEach((r) => { if (r.key in D && r.value !== "" && r.value !== null) s[r.key] = r.value; }); } catch { /* use defaults */ }
  return s;
}
