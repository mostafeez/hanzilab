import Link from "next/link";
import type { Metadata } from "next";
import { loadPublicHome, getSettings } from "@/lib/settings";
import Icon from "@/components/Icon";
import JsonLd from "@/components/JsonLd";
export const revalidate = 60;
export const metadata: Metadata = { title: "HSK 3.0 Level 4 Lessons", description: "Browse HanziLab's HSK 3.0 Level 4 Chinese lessons. Each lesson has vocabulary with pinyin and audio, chat-style dialogues, grammar notes and practice exercises.", alternates: { canonical: "/courses" } };

export default async function Courses() {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const [h, cfg] = await Promise.all([loadPublicHome(), getSettings()]);
  return (<section className="mx-auto max-w-6xl px-5 py-12">
    <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted"><Link href="/" className="hover:text-ink">Home</Link> / <span>Lessons</span></nav>
    <h1 className="text-3xl font-bold md:text-4xl">HSK 3.0 Level 4 <span className="grad-text">Chinese lessons</span></h1>
    <p className="mt-2 max-w-2xl text-muted">Learn Chinese lesson by lesson with vocabulary, dialogues, grammar and checked practice. Create a free account to start.</p>
    <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{h.chapters.map((c: any) => { const soon = c.word_count + c.passage_count + c.exercise_count === 0;
      const inner = (<><div className="zh absolute -right-2 -top-4 text-8xl font-bold text-brand-light">{c.number}</div><span className="relative rounded-full bg-brand-light px-2.5 py-0.5 text-xs text-brand">{soon ? "Coming soon" : c.access_type === "free" || !cfg.premium_enabled ? "Free" : "Premium"}</span>
        <h2 className="zh relative mt-4 text-xl font-semibold">{c.title_zh}</h2><p className="relative text-sm text-muted">{c.title_en}</p>
        {!soon && <p className="relative mt-4 flex items-center justify-between text-sm"><span className="text-muted">{c.word_count} words · {c.passage_count} texts · {c.exercise_count} exercises</span><span className="flex items-center gap-1 text-brand">Details<Icon name="right" size={15} /></span></p>}</>);
      return soon ? <div key={c.content_key} className="card relative overflow-hidden opacity-70">{inner}</div> : <Link key={c.content_key} href={`/courses/${c.content_key}`} className="card relative block overflow-hidden">{inner}</Link>; })}</div>
    <JsonLd data={{ "@context": "https://schema.org", "@type": "ItemList", name: "HanziLab HSK 3.0 Level 4 lessons", itemListElement: h.chapters.filter((c: any) => c.word_count > 0).map((c: any, i: number) => ({ "@type": "ListItem", position: i + 1, url: `${site}/courses/${c.content_key}`, name: `${c.title_en} (${c.title_zh})` })) }} />
  </section>);
}
