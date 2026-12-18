import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { toggleResource, uploadResource } from "../ops-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Resources" };
export default async function Page() {
  const { sb } = await requirePermission("resources.write");
  const { data } = await sb.from("resources").select("id, title, mime_type, access_type, is_published").order("created_at", { ascending: false });
  return (<><h1 className="mb-1 text-2xl font-bold">Resource library</h1>
    <p className="mb-4 text-sm text-muted">PDF, MP3, WAV, PNG, JPG or WebP up to 20 MB. Files are private and served through short-lived links.</p>
    <form action={uploadResource} className="card mb-5 space-y-3"><input className="input" name="title" placeholder="Title" required maxLength={200} /><input className="input" name="description" placeholder="Description (optional)" maxLength={1000} />
      <input className="input" type="file" name="file" required accept=".pdf,.mp3,.wav,.png,.jpg,.jpeg,.webp" /><div className="flex gap-4 text-sm"><select className="input w-auto" name="access"><option value="premium">Premium</option><option value="free">Free</option></select><label className="flex items-center gap-1"><input type="checkbox" name="publish" defaultChecked /> Publish</label></div>
      <SubmitButton pendingText="Uploading…">Upload</SubmitButton></form>
    <div className="space-y-2">{(data ?? []).map((r) => <div key={r.id} className="card flex flex-wrap items-center gap-3 py-3"><b className="mr-auto">{r.title}</b><span className="text-xs text-muted">{r.mime_type} · {r.access_type} · {r.is_published ? "published" : "hidden"}</span>
      <form action={toggleResource}><input type="hidden" name="id" value={r.id} /><input type="hidden" name="publish" value={String(!r.is_published)} /><SubmitButton className="btn px-3 py-1 text-xs" pendingText="…">{r.is_published ? "Hide" : "Publish"}</SubmitButton></form></div>)}</div></>);
}
