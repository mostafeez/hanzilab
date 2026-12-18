import { requireUser } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { downloadResource } from "../actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Resources" };
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  const { sb } = await requireUser();
  const { data } = await sb.from("resources").select("id, title, description, mime_type, access_type").eq("is_published", true).order("created_at", { ascending: false });
  return (<><h1 className="mb-4 text-2xl font-bold">Resources</h1>{searchParams.msg && <p role="status" className="mb-3 rounded-xl bg-brand-light p-3 text-sm">{searchParams.msg}</p>}
    {(data ?? []).length === 0 && <p className="card text-muted">No resources available to you yet.</p>}
    <div className="grid gap-3 sm:grid-cols-2">{(data ?? []).map((r) => <form key={r.id} action={downloadResource} className="card"><input type="hidden" name="id" value={r.id} /><b>{r.title}</b><p className="text-sm text-muted">{r.description}</p><p className="my-1 text-xs text-muted">{r.mime_type} · {r.access_type}</p><SubmitButton className="btn" pendingText="Opening…">Download</SubmitButton></form>)}</div></>);
}
