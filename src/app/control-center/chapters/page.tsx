import { requirePermission } from "@/lib/auth/guard";
import { restoreVersion, setChapterAccess, setChapterStatus, setSectionOrder } from "../manage-actions";
export const dynamic = "force-dynamic";
export const metadata = { title: "Chapters" };

export default async function Chapters() {
  const { sb } = await requirePermission("content.read");
  const [{ data: chs }, canPublish, canWrite, { data: vers }] = await Promise.all([
    sb.from("chapters").select("id, number, title_zh, title_en, status, access_type, estimated_minutes, updated_at, section_order").order("number"),
    sb.rpc("has_permission", { p_perm: "content.publish" }), sb.rpc("has_permission", { p_perm: "content.write" }),
    sb.from("chapter_versions").select("chapter_id, version, created_at").order("version", { ascending: false }).limit(300),
  ]);
  const Btn = ({ children }: { children: React.ReactNode }) => <button className="btn px-3 py-1 text-xs">{children}</button>;
  return (<>
    <h1 className="mb-1 text-2xl font-semibold">Lessons</h1><p className="mb-4 text-sm text-muted">Publish, unpublish and set free or premium access. Open Edit to change details and words, or import JSON for full content.</p>
    {(chs ?? []).length === 0 && <p className="card text-muted">No lessons yet. Use Import lesson.</p>}
    <div className="space-y-3">{(chs ?? []).map((c) => (
      <div key={c.id} className="card flex flex-wrap items-center gap-3">
        <div className="zh grid h-10 w-10 place-items-center rounded-xl bg-brand-light text-lg text-brand">{c.number}</div>
        <div className="mr-auto min-w-0"><div className="zh font-semibold">{c.title_zh}</div><div className="truncate text-sm text-muted">{c.title_en}</div></div>
        <span className={`rounded-full px-2.5 py-0.5 text-xs ${c.status === "published" ? "bg-ok-soft text-ok" : "bg-brand-light text-brand"}`}>{c.status}</span>
        <span className="rounded-full bg-bg px-2.5 py-0.5 text-xs text-muted">{c.access_type}</span>
        <a className="btn px-3 py-1 text-xs" href={`/control-center/chapters/${c.id}`}>Edit</a>
        <a className="btn px-3 py-1 text-xs" href={`/control-center/chapters/${c.id}/export`}>Export JSON</a>
        {canPublish.data === true && <form action={setChapterStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={c.status === "published" ? "draft" : "published"} /><Btn>{c.status === "published" ? "Unpublish" : "Publish"}</Btn></form>}
        {canWrite.data === true && <form action={setChapterAccess}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="access" value={c.access_type === "free" ? "premium" : "free"} /><Btn>Make {c.access_type === "free" ? "premium" : "free"}</Btn></form>}
        {canWrite.data === true && <details className="w-full text-sm"><summary className="cursor-pointer text-brand">Section order and versions</summary>
          <form action={setSectionOrder} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={c.id} /><input className="input flex-1" name="order" defaultValue={(c.section_order as string[]).join(", ")} aria-label="Section order" /><button className="btn px-3 py-1 text-xs">Save order</button></form>
          <p className="mt-1 text-xs text-muted">Allowed: learning_objectives, warm_up, vocabulary, texts, language_points, exercises, activities, summary. Empty sections are hidden.</p>
          <form action={restoreVersion} className="mt-2 flex flex-wrap gap-2"><input type="hidden" name="id" value={c.id} /><select className="input w-auto" name="version">{(vers ?? []).filter((v) => v.chapter_id === c.id).slice(0, 15).map((v) => <option key={v.version} value={v.version}>v{v.version} · {new Date(v.created_at).toLocaleString()}</option>)}</select><button className="btn px-3 py-1 text-xs">Restore as draft</button></form></details>}
      </div>))}</div>
  </>);
}
