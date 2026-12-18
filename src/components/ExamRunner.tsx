"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { saveExamAnswers, submitExam } from "@/app/(app)/student/actions";
import { track } from "@/lib/analytics";
type Q = { content_key: string; type: string; prompt: string; options: string[]; passage: string | null; points: number };
type Review = { id: string; prompt: string; your_answer: string | null; correct_answer: string; correct: boolean; explanation: string | null };
export default function ExamRunner(p: { attemptId: string; title: string; deadline: string; submitted: boolean; result: { score: number; total: number; passed: boolean } | null; saved: Record<string, string>; questions: Q[] }) {
  const [ans, setAns] = useState<Record<string, string>>(p.saved), [left, setLeft] = useState(() => Math.max(0, Math.floor((new Date(p.deadline).getTime() - Date.now()) / 1000)));
  const [res, setRes] = useState<{ score: number; total: number; passed: boolean; late?: boolean; review?: Review[]; error?: string } | null>(p.result), [pending, start] = useTransition(), sent = useRef(p.submitted);
  const submit = () => { if (sent.current) return; sent.current = true; start(async () => { const r = await submitExam(p.attemptId, ans); setRes(r as any); if (!("error" in r)) track("mock_exam_complete"); }); };
  useEffect(() => { if (p.submitted) return; const t = setInterval(() => setLeft((s) => { if (s <= 1) { clearInterval(t); submit(); return 0; } return s - 1; }), 1000); return () => clearInterval(t); }, []);   // eslint-disable-line
  useEffect(() => { if (p.submitted || sent.current) return; const t = setTimeout(() => { saveExamAnswers(p.attemptId, ans); }, 1200); return () => clearTimeout(t); }, [ans]);          // eslint-disable-line
  const mm = String(Math.floor(left / 60)).padStart(2, "0"), ss = String(left % 60).padStart(2, "0");
  if (res && !("error" in res && res.error)) return (<div><h1 className="text-2xl font-bold">{p.title}</h1>
    <div className="glass my-4 rounded-3xl p-6 text-center"><div className="text-4xl font-bold text-brand">{res.score}/{res.total}</div><p className={res.passed ? "text-ok" : "text-muted"}>{res.passed ? "Passed" : "Not passed yet"}{res.late ? " · submitted after the deadline" : ""}</p></div>
    {res.review?.map((r) => <div key={r.id} className="card mb-2 text-sm"><b>{r.prompt}</b><p className={r.correct ? "text-ok" : ""}>{r.correct ? "Correct" : "Wrong"}. Your answer: {r.your_answer ?? "—"}{!r.correct && ` · Correct: ${String(r.correct_answer)}`}</p>{r.explanation && <p className="text-muted">{r.explanation}</p>}</div>)}<a href="/student/exams" className="btn mt-2">Back to exams</a></div>);
  return (<div><div className="sticky top-16 z-10 mb-4 flex items-center rounded-2xl bg-surface/90 px-4 py-2 backdrop-blur"><h1 className="mr-auto font-bold">{p.title}</h1><span className={`font-mono text-lg ${left < 60 ? "text-danger" : "text-brand"}`} aria-live="off">{mm}:{ss}</span></div>
    {p.questions.map((q, i) => (<div key={q.content_key} className="card mb-3">{q.passage && <p className="zh mb-2 rounded-xl bg-brand-light p-3">{q.passage}</p>}<b>{i + 1}. {q.prompt}</b>
      {q.options.length ? q.options.map((o) => <button key={o} onClick={() => setAns({ ...ans, [q.content_key]: o })} className={`btn mt-2 block w-full text-left ${ans[q.content_key] === o ? "btn-primary" : ""}`}>{o}</button>)
        : <input className="input mt-2" value={ans[q.content_key] ?? ""} onChange={(e) => setAns({ ...ans, [q.content_key]: e.target.value })} />}</div>))}
    {res && "error" in res && <p role="alert" className="mb-2 text-sm">{res.error}</p>}
    <button className="btn btn-primary" disabled={pending} onClick={submit}>{pending && <span className="spin" />}Submit exam</button></div>);
}
