import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import Icon from "@/components/Icon";
import { getSettings } from "@/lib/settings";
export const dynamic = "force-dynamic"; export const metadata = { title: "Lessons" };

export default async function Lessons() {
  const { sb } = await requireUser();
  const [cfg, ch, pr, prem] = await Promise.all([getSettings(),
    sb.from("chapters").select("content_key, number, title_zh, title_en, description, access_type, estimated_minutes, word_count, passage_count, exercise_count").eq("status", "published").order("number"),
    sb.from("learning_progress").select("status, chapters(content_key)"), sb.rpc("has_premium"),
  ]);
  const status = new Map((pr.data ?? []).map((r: any) => [r.chapters?.content_key, r.status]));
  return (<><div className="mb-6"><h1 className="text-2xl font-bold">Lessons</h1><p className="text-muted">HSK 3.0 Level 4. Pick a lesson to start or continue.</p></div>
    {(ch.data ?? []).length === 0 && <p className="card text-muted">No lessons are published yet.</p>}
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">{(ch.data ?? []).map((c) => { const st = status.get(c.content_key); const soon = c.word_count + c.passage_count + c.exercise_count === 0; const locked = c.access_type === "premium" && prem.data !== true; const Card = soon ? "div" : Link;
      return (<Card key={c.content_key} href={`/lesson/${c.content_key}`} className={`card group overflow-hidden p-0 ${soon ? "opacity-70 hover:translate-y-0" : ""}`}>
        <div className="relative bg-gradient-to-br from-brand to-accent p-5 text-white"><div className="zh absolute -right-1 -top-3 text-8xl font-bold opacity-20">{c.number}</div>
          <div className="relative flex items-center justify-between text-xs"><span className="rounded-full bg-white/20 px-2.5 py-0.5">Lesson {c.number}</span><span className="rounded-full bg-white/20 px-2.5 py-0.5">{soon ? "Coming soon" : c.access_type === "free" || !cfg.premium_enabled ? "Free" : "Premium"}</span></div>
          <h2 className="zh relative mt-4 text-2xl font-semibold">{c.title_zh}</h2><p className="relative text-sm opacity-90">{c.title_en}</p></div>
        {soon ? <div className="p-5 text-sm text-muted">This lesson is being prepared.</div> : <div className="p-5">{c.description && <p className="mb-3 text-sm text-muted">{c.description}</p>}
          <div className="grid grid-cols-3 gap-2 text-center text-xs"><div className="rounded-xl bg-brand-light p-2"><div className="text-lg font-bold text-brand">{c.word_count}</div>Words</div><div className="rounded-xl bg-brand-light p-2"><div className="text-lg font-bold text-brand">{c.passage_count}</div>Texts</div><div className="rounded-xl bg-brand-light p-2"><div className="text-lg font-bold text-brand">{c.exercise_count}</div>Exercises</div></div>
          <div className="mt-4 flex items-center justify-between text-sm"><span className={`flex items-center gap-1 ${st === "completed" ? "text-ok" : "text-muted"}`}>{st === "completed" ? <><Icon name="check" size={16} />Completed</> : st ? "In progress" : locked ? "Locked" : "Not started"}{c.estimated_minutes ? ` · ${c.estimated_minutes} min` : ""}</span>
            <span className="flex items-center gap-1 font-medium text-brand transition group-hover:translate-x-1">{locked ? "View" : st ? "Continue" : "Start"}<Icon name="right" size={16} /></span></div></div>}</Card>); })}</div></>);
}
