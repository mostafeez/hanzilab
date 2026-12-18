"use server";
import { revalidateTag } from "next/cache";
import { requirePermission } from "@/lib/auth/guard";
import { parseChapterJson, type ChapterSummary } from "@/lib/validation/chapter";

export type ValidateResult = { ok: true; summary: ChapterSummary; id: string; title: string } | { ok: false; errors: { path: string; message: string }[] };

export async function validateChapter(raw: string): Promise<ValidateResult> {
  await requirePermission("content.write");
  const r = parseChapterJson(raw);
  return r.ok ? { ok: true, summary: r.summary, id: r.data.chapter.id, title: r.data.chapter.title_en } : r;
}

export async function importChapter(raw: string, publish: boolean, confirmOverwrite: boolean): Promise<{ ok: boolean; message: string }> {
  const { sb } = await requirePermission("content.write");
  const r = parseChapterJson(raw); // validated again on the server; the client is never trusted
  if (!r.ok) return { ok: false, message: "Validation failed." };
  const { data, error } = await sb.rpc("import_chapter", { p: r.data, p_publish: publish, p_confirm_overwrite: confirmOverwrite });
  if (error) {
    if (error.code === "P0001") return { ok: false, message: "This chapter is already published. Tick 'overwrite published content' to replace it." };
    if (error.code === "42501") return { ok: false, message: "You do not have permission for this action." };
    return { ok: false, message: "Import failed. Nothing was changed." };
  }
  revalidateTag("public");
  return { ok: true, message: `Imported as ${data.status}, version ${data.version}.` };
}
