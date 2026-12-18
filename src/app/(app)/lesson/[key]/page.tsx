import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import Workspace from "@/components/Workspace";
import { sortPassages } from "@/lib/passage-order";
export const dynamic = "force-dynamic";

export default async function Lesson({ params }: { params: { key: string } }) {
  const { sb } = await requireUser();
  const J = "chapters!inner(content_key)";   // join + filter by key so all queries run at once (one network round trip)
  const [chRes, vocab, passages, points, exercises, marks, notes] = await Promise.all([
    sb.from("chapters").select("id, title_zh, title_en, access_type, section_order, content_extra, word_count, passage_count, exercise_count").eq("content_key", params.key).maybeSingle(),
    sb.from("vocabulary").select(`id, word, pinyin, meaning_en, meaning_bn, part_of_speech, audio_path, examples, ${J}`).eq("chapters.content_key", params.key).eq("is_active", true).order("sort_order"),
    sb.from("passages").select(`id, title, kind, sort_order, audio_path, ${J}, passage_lines(id, speaker, gender, chinese, pinyin, translation_en, audio_path, sort_order)`).eq("chapters.content_key", params.key).eq("is_active", true).order("sort_order").order("sort_order", { referencedTable: "passage_lines" }),
    sb.from("language_points").select(`id, title, structure, explanation_en, explanation_bn, examples, common_mistakes, ${J}`).eq("chapters.content_key", params.key).eq("is_active", true).order("sort_order"),
    sb.from("exercises").select(`id, type, question, options, config, ${J}`).eq("chapters.content_key", params.key).eq("is_active", true).order("sort_order"),
    sb.from("vocabulary_bookmarks").select("vocabulary_id"),
    sb.from("vocabulary_notes").select("vocabulary_id, note"),
  ]);
  const ch = chRes.data;
  if (!ch) notFound();
  const empty = !vocab.data?.length && !passages.data?.length && !exercises.data?.length;
  if (empty) return (
    <section className="mx-auto max-w-xl px-4 py-16 text-center">
      <h1 className="zh text-2xl">{ch.title_zh}</h1>
      <p className="mt-3 text-muted">{ch.word_count + ch.passage_count + ch.exercise_count === 0 ? "This lesson is coming soon." : ch.access_type === "premium" ? "This lesson is part of Premium. Access is granted by your plan." : "This lesson has no content yet."}</p>
      <div className="mt-4 flex justify-center gap-2"><Link href="/" className="btn">Back to lessons</Link>{ch.access_type === "premium" && ch.word_count + ch.passage_count + ch.exercise_count > 0 && <Link href="/student/upgrade" className="btn btn-primary">See Premium</Link>}</div>
    </section>
  );
  return <Workspace chapterId={ch.id} titleZh={ch.title_zh ?? ""} titleEn={ch.title_en ?? ""} sectionOrder={(ch.section_order as string[]) ?? []} extra={(ch.content_extra as any) ?? {}}
    vocab={(vocab.data ?? []) as any} passages={sortPassages((passages.data ?? []) as any[]) as any} points={(points.data ?? []) as any} exercises={(exercises.data ?? []) as any}
    bookmarked={(marks.data ?? []).map((m) => m.vocabulary_id)} notes={Object.fromEntries((notes.data ?? []).map((n) => [n.vocabulary_id, n.note]))} />;
}
