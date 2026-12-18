import { requirePermission } from "@/lib/auth/guard";
import ExamImportForm from "@/components/ExamImportForm";
export const dynamic = "force-dynamic"; export const metadata = { title: "Mock exams" };
export default async function Page() {
  const { sb } = await requirePermission("content.write");
  const { data } = await sb.from("exams").select("id, title, status, access_type, duration_minutes, pass_pct").order("created_at", { ascending: false });
  return (<><h1 className="mb-1 text-2xl font-bold">Mock exams</h1><p className="mb-4 text-sm text-muted">Upload exam JSON (see docs/JSON_CONTENT_GUIDE.md). Answers are kept on the server.</p><ExamImportForm />
    <div className="mt-5 space-y-2">{(data ?? []).map((e) => <div key={e.id} className="card flex flex-wrap items-center gap-3 py-3"><b className="mr-auto">{e.title}</b><span className="text-xs text-muted">{e.duration_minutes} min · pass {e.pass_pct}% · {e.access_type} · {e.status}</span></div>)}</div></>);
}
