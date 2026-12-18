import Link from "next/link";
import { requireUser, getShell } from "@/lib/auth/guard";
import { fmtDate, safeTz } from "@/lib/format";
import Clock from "@/components/Clock";
import Icon from "@/components/Icon";
export const dynamic = "force-dynamic"; export const metadata = { title: "Dashboard" };

function streak(days: Set<string>) { let n = 0; const d = new Date(); if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1); while (days.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); } return n; }
const greet = () => { const h = new Date().getUTCHours(); return "Welcome back"; };

export default async function Dashboard() {
  const { sb, user } = await requireUser();
  const tz = safeTz((await getShell())?.profile?.timezone);
  const since = new Date(Date.now() - 60 * 864e5).toISOString();
  const [profile, progress, marks, chapters, attempts, exams, notes, folders, ann, notifs] = await Promise.all([
    sb.from("profiles").select("display_name").eq("id", user.id).maybeSingle(),
    sb.from("learning_progress").select("status, chapters(content_key, title_zh, title_en)").order("last_viewed_at", { ascending: false }),
    sb.from("vocabulary_bookmarks").select("vocabulary_id", { count: "exact", head: true }),
    sb.from("chapters").select("content_key, number, title_zh, title_en, word_count").eq("status", "published").or("word_count.gt.0,passage_count.gt.0,exercise_count.gt.0").order("number"),
    sb.from("exercise_attempts").select("created_at, is_correct").gte("created_at", since).limit(2000),
    sb.from("exam_attempts").select("score, total").not("submitted_at", "is", null),
    sb.from("user_notes").select("id, title, body, updated_at").order("updated_at", { ascending: false }).limit(3),
    sb.from("note_folders").select("id, name"),
    sb.from("announcements").select("id, title, body, publish_at").order("publish_at", { ascending: false }).limit(4),
    sb.from("notifications").select("id, title, read_at").order("created_at", { ascending: false }).limit(3),
  ]);
  const rows = (progress.data ?? []) as any[], all = chapters.data ?? [];
  const doneKeys = new Set(rows.filter((r) => r.status === "completed").map((r) => r.chapters?.content_key));
  const doneCount = all.filter((c) => doneKeys.has(c.content_key)).length, remaining = all.length - doneCount;
  const wordsDone = all.filter((c) => doneKeys.has(c.content_key)).reduce((n, c) => n + c.word_count, 0), wordsAll = all.reduce((n, c) => n + c.word_count, 0);
  const att = attempts.data ?? [], acc = att.length ? Math.round((att.filter((a) => a.is_correct).length / att.length) * 100) : 0;
  const days = new Set(att.map((a) => a.created_at.slice(0, 10)));
  const ex = exams.data ?? [], exAvg = ex.length ? Math.round(ex.reduce((n, e) => n + (Number(e.total) ? (Number(e.score) / Number(e.total)) * 100 : 0), 0) / ex.length) : null;
  const pct = all.length ? Math.round((doneCount / all.length) * 100) : 0;
  const next = rows.find((r) => r.status !== "completed")?.chapters ?? all.find((c) => !doneKeys.has(c.content_key));
  const C = 2 * Math.PI * 52;
  const stats: [string, string | number, string, string][] = [
    ["Lessons completed", `${doneCount}/${all.length}`, "check", "Finished lessons"], ["Lessons remaining", remaining, "layers", "Still to do"], ["Words learned", `${wordsDone}/${wordsAll}`, "book", "From completed lessons"], ["Words bookmarked", marks.count ?? 0, "bookmark", "Saved for review"],
    ["Study streak", `${streak(days)} d`, "flame", "Days in a row"], ["Answer accuracy", att.length ? `${acc}%` : "-", "target", `${att.length} answers, last 60 days`], ["Mock exams", ex.length, "timer", exAvg === null ? "No exams yet" : `Average ${exAvg}%`], ["Notes", notes.data?.length ?? 0, "note", `${folders.data?.length ?? 0} folders`],
  ];
  const quick = [["/lessons", "Lessons", "layers"], ["/student/exams", "Mock exams", "timer"], ["/student/bookmarks", "My words", "bookmark"], ["/student/notes", "Notes", "note"], ["/student/resources", "Resources", "file"], ["/student/support", "Help desk", "chat"]];
  return (<div className="mx-auto max-w-6xl space-y-6">
    <div className="glass relative overflow-hidden rounded-3xl p-6"><div className="blob -right-10 -top-16 h-52 w-52 bg-accent" />
      <div className="relative flex flex-wrap items-center gap-6">
        <svg width="112" height="112" viewBox="0 0 124 124" role="img" aria-label={`Overall progress ${pct}%`}><circle cx="62" cy="62" r="52" fill="none" stroke="rgb(var(--brand-light))" strokeWidth="12" /><circle className="ring" cx="62" cy="62" r="52" fill="none" stroke="rgb(var(--brand))" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)} transform="rotate(-90 62 62)" /><text x="62" y="69" textAnchor="middle" fontSize="26" fontWeight="700" fill="rgb(var(--ink))">{pct}%</text></svg>
        <div className="min-w-0 flex-1"><p className="text-sm text-muted">{greet()}</p><h1 className="truncate text-2xl font-bold md:text-3xl">{profile.data?.display_name ?? "Student"}</h1><p className="mt-1 text-sm text-muted">{doneCount} of {all.length} lessons complete. {remaining > 0 ? `${remaining} to go.` : "All done."}</p>
          {next && <Link href={`/lesson/${next.content_key}`} className="btn btn-primary mt-3"><Icon name="play" size={14} />Continue: <span className="zh">{next.title_zh}</span></Link>}</div>
        <Clock tz={tz} /></div></div>

    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([l, v, i, sub]) => (<div key={l} className="card flex items-start gap-3 p-4"><span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-brand-light text-brand"><Icon name={i} /></span><div className="min-w-0"><div className="text-xl font-bold leading-tight">{v}</div><div className="truncate text-sm">{l}</div><div className="truncate text-xs text-muted">{sub}</div></div></div>))}</div>

    <div className="grid gap-6 lg:grid-cols-3">
      <section className="card lg:col-span-2"><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><Icon name="news" />Notice board</h2><Link href="/student/notifications" className="text-sm text-brand">All notifications</Link></div>
        {(ann.data ?? []).length === 0 && (notifs.data ?? []).length === 0 && <p className="text-sm text-muted">No news yet.</p>}
        <div className="space-y-3">{(ann.data ?? []).map((a) => (<div key={a.id} className="rounded-xl bg-brand-light p-3"><div className="flex items-center justify-between gap-2"><b className="text-sm">{a.title}</b><span className="shrink-0 text-xs text-muted">{fmtDate(a.publish_at, tz)}</span></div><p className="mt-0.5 text-sm text-muted">{a.body}</p></div>))}
          {(notifs.data ?? []).map((n) => (<Link key={n.id} href="/student/notifications" className="flex items-center gap-2 text-sm">{!n.read_at && <span className="h-2 w-2 rounded-full bg-danger" />}<span className={n.read_at ? "text-muted" : "font-medium"}>{n.title}</span></Link>))}</div></section>
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="link" />Quick links</h2><div className="grid grid-cols-2 gap-2">{quick.map(([h, l, i]) => (<Link key={h} href={h} className="flex flex-col items-center gap-1 rounded-xl bg-brand-light p-3 text-center text-sm transition hover:-translate-y-0.5 hover:shadow active:scale-95"><Icon name={i} size={22} className="text-brand" />{l}</Link>))}</div></section>
    </div>

    <div className="grid gap-6 lg:grid-cols-3">
      <section className="card lg:col-span-2"><div className="mb-3 flex items-center justify-between"><h2 className="flex items-center gap-2 font-semibold"><Icon name="note" />Recent notes</h2><Link href="/student/notes" className="text-sm text-brand">Open notes</Link></div>
        {(notes.data ?? []).length === 0 ? <p className="text-sm text-muted">No notes yet. <Link href="/student/notes" className="text-brand">Write your first note.</Link></p> : <div className="grid gap-3 sm:grid-cols-3">{(notes.data ?? []).map((n) => <Link key={n.id} href="/student/notes" className="rounded-xl bg-brand-light p-3 text-sm"><b className="block truncate">{n.title || "Untitled"}</b><span className="line-clamp-3 text-muted">{n.body}</span></Link>)}</div>}</section>
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="folder" />Folders</h2>{(folders.data ?? []).length === 0 ? <p className="text-sm text-muted">Create folders to organise notes.</p> : <div className="flex flex-wrap gap-2">{(folders.data ?? []).map((f) => <Link key={f.id} href={`/student/notes?folder=${f.id}`} className="rounded-full bg-brand-light px-3 py-1 text-sm">{f.name}</Link>)}</div>}</section>
    </div></div>);
}
