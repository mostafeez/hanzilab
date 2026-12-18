import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { deleteAnnouncement, saveAnnouncement } from "../ops-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Announcements" };
export default async function Page() {
  const { sb } = await requirePermission("announcements.write");
  const { data } = await sb.from("announcements").select("id, title, body, audience, is_published").order("created_at", { ascending: false }).limit(50);
  return (<><h1 className="mb-4 text-2xl font-bold">Announcements</h1>
    <form action={saveAnnouncement} className="card mb-5 space-y-3">
      <input className="input" name="title" placeholder="Title" required maxLength={200} />
      <textarea className="input" name="body" placeholder="Message" rows={3} required maxLength={5000} />
      <div className="flex flex-wrap gap-3 text-sm"><select className="input w-auto" name="audience"><option value="all">Everyone</option><option value="free">Free students</option><option value="premium">Premium students</option></select>
        <label>Publish at <input className="input w-auto" type="datetime-local" name="publish_at" /></label><label>Expires <input className="input w-auto" type="datetime-local" name="expires_at" /></label>
        <label className="flex items-center gap-1"><input type="checkbox" name="publish" defaultChecked /> Publish</label></div>
      <SubmitButton pendingText="Saving…">Save announcement</SubmitButton></form>
    <div className="space-y-2">{(data ?? []).map((a) => <div key={a.id} className="card flex items-start gap-3"><div className="mr-auto"><div className="font-medium">{a.title} <span className="text-xs text-muted">· {a.audience} · {a.is_published ? "published" : "draft"}</span></div><p className="text-sm text-muted">{a.body}</p></div>
      <form action={deleteAnnouncement}><input type="hidden" name="id" value={a.id} /><SubmitButton className="btn px-3 py-1 text-xs" pendingText="…">Delete</SubmitButton></form></div>)}</div></>);
}
