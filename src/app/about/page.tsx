import Link from "next/link";
import Icon from "@/components/Icon";
export const revalidate = 3600;
export const metadata = { title: "About HanziLab", description: "HanziLab makes learning Chinese interactive, structured and enjoyable with HSK 3.0 lessons, dialogues, practice and mock exams.", alternates: { canonical: "/about" } };
const points = [["layers", "Structured by HSK 3.0", "Lessons follow the HSK 3.0 levels so you always know what comes next."], ["chat", "Learn from real dialogues", "Read conversations as chats, tap to hear them, and switch pinyin and meaning on or off."], ["target", "Practice that is checked", "Exercises and mock exams are marked on the server, with explanations."], ["shield", "Private by design", "Your notes, progress and payments are visible only to you and authorised staff."]];
export default function About() {
  return (<section className="mx-auto max-w-4xl px-5 py-16"><h1 className="text-4xl font-bold">About <span className="grad-text">HanziLab</span></h1>
    <p className="mt-3 max-w-2xl text-lg text-muted">HanziLab (汉字实验室) makes Chinese learning interactive, accessible, structured and enjoyable.</p>
    <div className="mt-10 grid gap-4 sm:grid-cols-2">{points.map(([i, t, d]) => <div key={t} className="card"><span className="mb-3 grid h-10 w-10 place-items-center rounded-xl bg-brand-light text-brand"><Icon name={i} /></span><h2 className="font-semibold">{t}</h2><p className="mt-1 text-sm text-muted">{d}</p></div>)}</div>
    <Link href="/signup" className="btn btn-primary mt-10 inline-flex">Start learning<Icon name="right" size={16} /></Link></section>);
}
