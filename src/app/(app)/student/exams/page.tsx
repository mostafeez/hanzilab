import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { startExam } from "../actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Mock exams" };
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  const { sb } = await requireUser();
  const [ex, at] = await Promise.all([sb.from("exams").select("id, title, description, duration_minutes, pass_pct, access_type").eq("status", "published").order("created_at"),
    sb.from("exam_attempts").select("id, exam_id, score, total, passed, submitted_at, started_at").order("started_at", { ascending: false }).limit(20)]);
  return (<><h1 className="mb-4 text-2xl font-bold">Mock exams</h1>{searchParams.msg && <p role="status" className="mb-3 rounded-xl bg-brand-light p-3 text-sm">{searchParams.msg}</p>}
    {(ex.data ?? []).length === 0 && <p className="card text-muted">No exams are published yet.</p>}
    <div className="grid gap-4 sm:grid-cols-2">{(ex.data ?? []).map((e) => <form key={e.id} action={startExam} className="card"><input type="hidden" name="exam" value={e.id} /><h2 className="font-semibold">{e.title}</h2><p className="text-sm text-muted">{e.description}</p><p className="my-2 text-xs text-muted">{e.duration_minutes} min · pass at {e.pass_pct}% · {e.access_type}</p><SubmitButton pendingText="Starting…">Start / resume</SubmitButton></form>)}</div>
    {(at.data ?? []).length > 0 && <><h2 className="mb-2 mt-6 font-semibold">Your attempts</h2><div className="space-y-2">{(at.data ?? []).map((a) => <Link key={a.id} href={`/student/exams/${a.id}`} className="card flex justify-between py-3 text-sm"><span>{new Date(a.started_at).toLocaleString()}</span><span className="text-muted">{a.submitted_at ? `${a.score}/${a.total} · ${a.passed ? "passed" : "not passed"}` : "in progress"}</span></Link>)}</div></>}</>);
}
