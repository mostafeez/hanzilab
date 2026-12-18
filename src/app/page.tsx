import Link from "next/link";
import { getSettings, loadPublicHome } from "@/lib/settings";
import Icon from "@/components/Icon";

export const revalidate = 60;
type C = { content_key: string; number: number; title_zh: string | null; title_en: string | null; description: string | null; access_type: string; estimated_minutes: number | null; word_count: number; passage_count: number; exercise_count: number };

export default async function Home() {
  const [cfg, h] = await Promise.all([getSettings(), loadPublicHome()]);
  const chapters = h.chapters as C[];
  return (
    <section className="mx-auto max-w-6xl px-3 py-6 md:px-5 md:py-10">
      <div className="mb-5 md:mb-8"><h1 className="text-2xl font-extrabold md:text-4xl">{cfg.hero_title}</h1><p className="mt-1 max-w-xl text-sm text-muted md:text-base">HSK 3.0 Level 4 lessons. Pick a lesson and log in to start learning.</p></div>
      {chapters.length === 0 && <p className="card text-sm text-muted">Lessons are coming soon.</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-5 lg:grid-cols-3">{chapters.map((c) => {
        const soon = c.word_count + c.passage_count + c.exercise_count === 0; const free = c.access_type === "free" || !cfg.premium_enabled;
        const body = (<>
          <div className="zh pointer-events-none absolute -right-1 -top-3 text-7xl font-bold text-brand-light transition group-hover:text-accent/30 md:text-8xl">{c.number}</div>
          <span className={`relative rounded-full px-2 py-0.5 text-[11px] font-medium ${soon ? "bg-brand-light text-muted" : free ? "bg-ok-soft text-ok" : "bg-brand-light text-brand"}`}>{soon ? "Coming soon" : free ? "Free" : "Premium"}</span>
          <h2 className="zh relative mt-3 text-lg font-semibold md:text-xl">{c.title_zh}</h2><p className="relative text-sm text-muted">{c.title_en}</p>
          {!soon && <div className="relative mt-3 flex items-center justify-between text-xs md:text-sm"><span className="text-muted">{c.word_count} words · {c.passage_count} texts · {c.exercise_count} exercises</span><span className="flex shrink-0 items-center gap-1 font-medium text-brand">Details<Icon name="right" size={14} /></span></div>}</>);
        return soon ? <div key={c.content_key} className="card relative overflow-hidden opacity-70">{body}</div> : <Link key={c.content_key} href={`/login?next=${encodeURIComponent("/lesson/" + c.content_key)}`} className="card group relative block overflow-hidden active:scale-[.98]">{body}</Link>; })}</div>
    </section>);
}
