import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth/guard";
import ExamRunner from "@/components/ExamRunner";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: { attempt: string } }) {
  const { sb } = await requireUser();
  const { data: a } = await sb.from("exam_attempts").select("id, exam_id, deadline, submitted_at, score, total, passed, answers").eq("id", params.attempt).maybeSingle(); if (!a) notFound();
  const [{ data: e }, { data: q }] = await Promise.all([sb.from("exams").select("title").eq("id", a.exam_id).maybeSingle(),
    sb.from("exam_questions").select("content_key, type, prompt, options, passage, points").eq("exam_id", a.exam_id).eq("is_active", true).order("sort_order")]);
  return <ExamRunner attemptId={a.id} title={e?.title ?? "Exam"} deadline={a.deadline} submitted={!!a.submitted_at} result={a.submitted_at ? { score: a.score, total: a.total, passed: a.passed } : null} saved={a.answers ?? {}} questions={(q ?? []) as any} />;
}
