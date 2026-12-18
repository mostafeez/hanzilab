"use server";
import { requireUser } from "@/lib/auth/guard";

export async function checkAnswer(exerciseId: string, answer: string | string[] | Record<string, string>) {
  const { sb } = await requireUser();
  const { data, error } = await sb.rpc("check_exercise", { p_exercise: exerciseId, p_answer: answer });
  if (error) return { error: "Could not check that answer." };
  return data as { correct: boolean; score: number; explanation: string | null };
}

export async function completeChapter(chapterId: string) {
  const { sb } = await requireUser();
  const { data, error } = await sb.rpc("complete_chapter", { p_chapter: chapterId });
  if (error) return { error: "Could not complete the chapter." };
  return data as { completed: boolean; score_pct: number; required_pct: number; unanswered: number };
}

export async function toggleBookmark(vocabId: string) {
  const { sb, user } = await requireUser();
  const { data } = await sb.from("vocabulary_bookmarks").select("vocabulary_id").eq("vocabulary_id", vocabId).maybeSingle();
  if (data) await sb.from("vocabulary_bookmarks").delete().eq("vocabulary_id", vocabId);
  else await sb.from("vocabulary_bookmarks").insert({ user_id: user.id, vocabulary_id: vocabId });
  return !data;
}

export async function saveNote(vocabId: string, note: string) {
  const { sb, user } = await requireUser(); const t = note.trim().slice(0, 2000);
  if (!t) await sb.from("vocabulary_notes").delete().eq("vocabulary_id", vocabId);
  else await sb.from("vocabulary_notes").upsert({ user_id: user.id, vocabulary_id: vocabId, note: t, updated_at: new Date().toISOString() });
}
