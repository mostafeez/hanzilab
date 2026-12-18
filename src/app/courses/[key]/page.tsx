import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { loadPublicLesson, loadPublicHome, getSettings } from "@/lib/settings";
import Icon from "@/components/Icon";
import JsonLd from "@/components/JsonLd";
export const revalidate = 300;
type P = { params: { key: string } };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const d = await loadPublicLesson(params.key); if (!d) return { title: "Lesson not found", robots: { index: false } };
  const l = d.lesson, ready = l.word_count + l.passage_count + l.exercise_count > 0;
  const title = `Lesson ${l.number}: ${l.title_en} (${l.title_zh}) - HSK 4`;
  const description = `Learn Chinese with HSK 3.0 Level 4 Lesson ${l.number}, "${l.title_en}": ${l.word_count} vocabulary words with pinyin, ${l.passage_count} dialogues and texts, grammar and ${l.exercise_count} practice exercises.`;
  return { title, description, alternates: { canonical: `/courses/${params.key}` }, robots: { index: ready, follow: true }, openGraph: { type: "article", title, description, url: `/courses/${params.key}` } };
}

export default async function LessonOverview({ params }: P) {
  const [d, all, cfg] = await Promise.all([loadPublicLesson(params.key), loadPublicHome(), getSettings()]);
  if (!d) notFound();
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000", l = d.lesson;
  const list = all.chapters.filter((c: any) => c.word_count + c.passage_count + c.exercise_count > 0), i = list.findIndex((c: any) => c.content_key === params.key), prev = list[i - 1], next = list[i + 1];
  const free = l.access_type === "free" || !cfg.premium_enabled;
  const learn = [`${l.word_count} new words with pinyin and meanings`, `${l.passage_count} dialogues and reading texts`, ...(d.grammar.length ? d.grammar.map((g: any) => `Grammar: ${g.title}`) : ["Grammar notes with examples"]), `${l.exercise_count} practice exercises with instant feedback`];
  return (<article className="mx-auto max-w-3xl px-5 py-12">
    <nav aria-label="Breadcrumb" className="mb-3 text-sm text-muted"><Link href="/" className="hover:text-ink">Home</Link> / <Link href="/courses" className="hover:text-ink">Lessons</Link> / <span>Lesson {l.number}</span></nav>
    <span className="rounded-full bg-brand-light px-2.5 py-0.5 text-xs text-brand">HSK 3.0 · Level 4 · {free ? "Free" : "Premium"}</span>
    <h1 className="zh mt-3 text-4xl font-bold">{l.title_zh}</h1><p className="text-xl text-muted">Lesson {l.number}: {l.title_en}</p>
    {l.description && <p className="mt-4">{l.description}</p>}
    <h2 className="mt-8 text-xl font-semibold">What you will learn</h2>
    <ul className="mt-3 space-y-2">{learn.map((x: string) => <li key={x} className="flex gap-2"><Icon name="check" size={18} className="mt-0.5 shrink-0 text-ok" />{x}</li>)}</ul>
    <div className="card mt-8 text-center"><h2 className="text-lg font-semibold">Start this lesson</h2><p className="mt-1 text-sm text-muted">Create a free account to open the full lesson: tap-to-hear words, chat-style dialogues, flashcards and exercises.</p><Link href="/signup" className="btn btn-primary mt-4">Create free account<Icon name="right" size={16} /></Link></div>
    <nav aria-label="Lesson navigation" className="mt-8 flex justify-between text-sm">{prev ? <Link href={`/courses/${prev.content_key}`} className="text-brand">← Lesson {prev.number}: {prev.title_en}</Link> : <span />}{next && <Link href={`/courses/${next.content_key}`} className="text-brand">Lesson {next.number}: {next.title_en} →</Link>}</nav>
    <JsonLd data={{ "@context": "https://schema.org", "@graph": [
      { "@type": "Course", name: `HSK 4 Lesson ${l.number}: ${l.title_en}`, alternateName: l.title_zh, description: `Lesson ${l.number} of HanziLab's HSK 3.0 Level 4 Chinese course.`, inLanguage: "en", teaches: "Mandarin Chinese", provider: { "@type": "Organization", name: "HanziLab", url: site }, url: `${site}/courses/${params.key}`, isAccessibleForFree: free, educationalLevel: "HSK 4" },
      { "@type": "BreadcrumbList", itemListElement: [{ "@type": "ListItem", position: 1, name: "Home", item: site }, { "@type": "ListItem", position: 2, name: "Lessons", item: `${site}/courses` }, { "@type": "ListItem", position: 3, name: `Lesson ${l.number}`, item: `${site}/courses/${params.key}` }] }] }} />
  </article>);
}
