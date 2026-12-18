import { requirePermission } from "@/lib/auth/guard";
export const dynamic = "force-dynamic"; export const metadata = { title: "Audit log" };
export default async function Page({ searchParams }: { searchParams: { p?: string } }) {
  const { sb } = await requirePermission("audit.read"); const page = Math.max(0, Number(searchParams.p ?? 0) || 0);
  const { data } = await sb.from("admin_audit_logs").select("id, action, target_type, target_id, created_at").order("id", { ascending: false }).range(page * 50, page * 50 + 49);
  return (<><h1 className="mb-4 text-2xl font-bold">Audit log</h1><div className="space-y-1">{(data ?? []).map((l) => <div key={l.id} className="card py-2 text-sm"><b>{l.action}</b> · {l.target_type} {l.target_id} <span className="text-xs text-muted">· {new Date(l.created_at).toLocaleString()}</span></div>)}</div>
    <div className="mt-4 flex gap-2">{page > 0 && <a className="btn" href={`?p=${page - 1}`}>← Newer</a>}{(data ?? []).length === 50 && <a className="btn" href={`?p=${page + 1}`}>Older →</a>}</div></>);
}
