import { requireUser } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import Icon from "@/components/Icon";
import Link from "next/link";
import { createFolder, deleteFolder, deleteNote, saveNoteEntry } from "./actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Notes" };

export default async function Notes({ searchParams }: { searchParams: { folder?: string } }) {
  const { sb } = await requireUser();
  const [folders, notes] = await Promise.all([sb.from("note_folders").select("id, name").order("name"), (() => { let q = sb.from("user_notes").select("id, title, body, folder_id, updated_at").order("updated_at", { ascending: false }).limit(100); if (searchParams.folder) q = q.eq("folder_id", searchParams.folder); return q; })()]);
  const F = folders.data ?? [];
  const Form = ({ n }: { n?: { id: string; title: string; body: string; folder_id: string | null } }) => (<form action={saveNoteEntry} className="space-y-2">{n && <input type="hidden" name="id" value={n.id} />}
    <input className="input" name="title" placeholder="Title" maxLength={120} defaultValue={n?.title} /><textarea className="input" name="body" rows={n ? 4 : 3} placeholder="Write a note…" maxLength={10000} defaultValue={n?.body} />
    <div className="flex flex-wrap gap-2"><select className="input w-auto" name="folder" defaultValue={n?.folder_id ?? searchParams.folder ?? ""}><option value="">No folder</option>{F.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select><SubmitButton pendingText="Saving…"><Icon name="check" size={16} />{n ? "Save" : "Add note"}</SubmitButton></div></form>);
  return (<div className="mx-auto max-w-5xl"><h1 className="mb-4 text-2xl font-bold">Notes</h1>
    <div className="mb-5 flex flex-wrap items-center gap-2"><Link href="/student/notes" className={`rounded-full px-3 py-1 text-sm ${!searchParams.folder ? "bg-brand text-white" : "bg-brand-light"}`}>All</Link>
      {F.map((f) => <span key={f.id} className={`flex items-center gap-1 rounded-full px-3 py-1 text-sm ${searchParams.folder === f.id ? "bg-brand text-white" : "bg-brand-light"}`}><Link href={`/student/notes?folder=${f.id}`}>{f.name}</Link><form action={deleteFolder}><input type="hidden" name="id" value={f.id} /><button aria-label={`Delete folder ${f.name}`} className="opacity-60 hover:opacity-100"><Icon name="x" size={12} /></button></form></span>)}
      <form action={createFolder} className="flex gap-1"><input className="input w-36 py-1 text-sm" name="name" placeholder="New folder" maxLength={60} required /><button className="btn px-2 py-1"><Icon name="plus" size={14} /></button></form></div>
    <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]"><div className="card h-fit"><h2 className="mb-2 font-semibold">New note</h2><Form /></div>
      <div className="space-y-3">{(notes.data ?? []).length === 0 && <p className="card text-muted">No notes here yet.</p>}
        {(notes.data ?? []).map((n) => (<details key={n.id} className="card"><summary className="flex cursor-pointer items-center gap-2"><b className="flex-1 truncate">{n.title || "Untitled"}</b><span className="text-xs text-muted">{new Date(n.updated_at).toLocaleDateString()}</span></summary><p className="mt-2 whitespace-pre-wrap text-sm text-muted">{n.body}</p><div className="mt-3"><Form n={n} /><form action={deleteNote} className="mt-2"><input type="hidden" name="id" value={n.id} /><SubmitButton className="btn text-danger" pendingText="…"><Icon name="trash" size={14} />Delete</SubmitButton></form></div></details>))}</div></div></div>);
}
