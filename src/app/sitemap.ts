import type { MetadataRoute } from "next";
import { loadPublicHome } from "@/lib/settings";
export const revalidate = 3600;
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const out: MetadataRoute.Sitemap = [{ url: site, changeFrequency: "weekly", priority: 1 }, { url: `${site}/courses`, changeFrequency: "weekly", priority: 0.9 }, { url: `${site}/about`, changeFrequency: "monthly", priority: 0.5 }];
  try { const h = await loadPublicHome(); h.chapters.filter((c: any) => c.word_count + c.passage_count + c.exercise_count > 0).forEach((c: any) => out.push({ url: `${site}/courses/${c.content_key}`, lastModified: c.updated_at, changeFrequency: "monthly", priority: 0.8 })); } catch (e) { console.error("sitemap error:", e); }
  return out;
}
