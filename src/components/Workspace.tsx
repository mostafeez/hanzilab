"use client";
import { useMemo, useState, useTransition } from "react";
import Icon from "./Icon";
import Avatar, { guessGender } from "./Avatar";
import { track } from "@/lib/analytics";
import { checkAnswer, completeChapter, toggleBookmark } from "@/app/(app)/lesson/actions";

type Ex = { chinese: string; pinyin?: string; translation_en?: string };
type Vocab = { id: string; word: string; pinyin: string; meaning_en: string; meaning_bn: string | null; part_of_speech: string | null; audio_path: string | null; examples: Ex[] };
type Line = { id: string; speaker: string | null; gender: string | null; chinese: string; pinyin: string | null; translation_en: string | null; audio_path: string | null };
type Passage = { id: string; title: string | null; kind: string; audio_path: string | null; passage_lines: Line[] };
type Point = { id: string; title: string; structure: string | null; explanation_en: string | null; explanation_bn: string | null; examples: any[]; common_mistakes: any[] };
type Exercise = { id: string; type: string; question: string; options: string[]; config: { pairs?: { left: string; right: string }[] } };
type Answer = string | string[] | Record<string, string>;
type Result = { correct: boolean; explanation: string | null } | { error: string };

const text = (x: any): string => (typeof x === "string" ? x : x?.text ?? x?.title ?? x?.question ?? x?.chinese ?? "");
function speak(t: string) { track("vocabulary_play"); try { const u = new SpeechSynthesisUtterance(t); u.lang = "zh-CN"; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* unsupported */ } }
/** Recorded audio plays only when tapped; without a link, browser speech is used (not native-speaker audio). */
function play(url: string | null | undefined, fallback: string) { if (url && /^https?:\/\//.test(url)) { track("dialogue_play"); new Audio(url).play().catch(() => speak(fallback)); } else speak(fallback); }

const TAB: Record<string, [string, string, string]> = { texts: ["texts", "Texts", "chat"], language_points: ["grammar", "Language Points", "book"], exercises: ["ex", "Exercises", "pencil"], activities: ["act", "Activities", "users"], summary: ["sum", "Summary", "trophy"] };
const SENT = /[^。！？!?]+[。！？!?]*/g, SENT_LATIN = /[^.!?。！？]+[.!?。！？]*/g;
/** Splits a long line into sentences; pinyin/meaning are attached per sentence only when the sentence counts line up. */
function segments(l: Line) {
  const zh = l.chinese.match(SENT)?.map((s) => s.trim()).filter(Boolean) ?? [l.chinese];
  if (zh.length < 2) return { parts: [{ zh: l.chinese, py: null as string | null, en: null as string | null }], whole: true };
  const py = l.pinyin?.match(SENT_LATIN)?.map((s) => s.trim()), en = l.translation_en?.match(SENT_LATIN)?.map((s) => s.trim());
  const okPy = !!py && py.length === zh.length, okEn = !!en && en.length === zh.length;
  return { parts: zh.map((z, i) => ({ zh: z, py: okPy ? py![i] : null, en: okEn ? en![i] : null })), whole: !(okPy && okEn), okPy, okEn };
}

function Toggle({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) {
  return <button className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition active:scale-95 ${on ? "bg-brand text-white" : "text-muted hover:bg-brand-light"}`} aria-pressed={on} onClick={() => set(!on)}>{label}</button>;
}

function Flashcards({ vocab }: { vocab: Vocab[] }) {
  const [i, setI] = useState(0), [flip, setFlip] = useState(false), [known, setKnown] = useState<Set<string>>(new Set());
  const v = vocab[i]; const go = (d: number) => { setFlip(false); setI((i + d + vocab.length) % vocab.length); };
  return (<div className="mx-auto max-w-md"><p className="mb-2 text-center text-sm text-muted">{i + 1} / {vocab.length} · {known.size} marked known</p>
    <button onClick={() => setFlip(!flip)} aria-label="Flip card" className="glass grid h-64 w-full place-items-center rounded-3xl p-6 text-center transition active:scale-[.98]">
      {!flip ? <div className="zh text-6xl">{v.word}</div> : <div><div className="text-2xl text-brand">{v.pinyin}</div><div className="mt-2 text-lg">{v.meaning_en}</div>{v.meaning_bn && <div className="text-sm text-muted">{v.meaning_bn}</div>}</div>}</button>
    <div className="mt-3 flex justify-center gap-2"><button className="btn" aria-label="Previous" onClick={() => go(-1)}><Icon name="left" size={16} /></button><button className="btn" aria-label="Listen" onClick={() => speak(v.word)}><Icon name="speaker" size={16} /></button>
      <button className="btn" onClick={() => setKnown((k) => { const n = new Set(k); n.has(v.id) ? n.delete(v.id) : n.add(v.id); return n; })}>{known.has(v.id) ? <><Icon name="check" size={16} />Known</> : "Mark known"}</button><button className="btn" aria-label="Next" onClick={() => go(1)}><Icon name="right" size={16} /></button></div></div>);
}

function ExerciseCard({ ex }: { ex: Exercise }) {
  const [res, setRes] = useState<Result | null>(null), [pending, start] = useTransition();
  const [picked, setPicked] = useState<string[]>([]), [map, setMap] = useState<Record<string, string>>({}), [fill, setFill] = useState(""), [blanks, setBlanks] = useState<string[]>([]);
  const multi = ex.type === "fill_blank" && ex.options.length > 0;   // several blanks: options hold the sentences, the answer is a list
  const bank = useMemo(() => { const parts = ex.question.split(/[：:]/); return parts.length < 2 ? [] : parts[parts.length - 1].split(/[、,，\s]+/).map((x) => x.trim()).filter(Boolean); }, [ex.question]);
  const send = (a: Answer) => start(async () => { setRes((await checkAnswer(ex.id, a)) as Result); });
  const reset = () => { setRes(null); setPicked([]); setMap({}); setFill(""); setBlanks([]); };
  const opts = ex.type === "true_false" && !ex.options.length ? ["True", "False"] : ex.options;
  const pairs = ex.config?.pairs ?? []; const rights = useMemo(() => [...new Set(pairs.map((p) => p.right))].sort(), [pairs]);
  return (<div className="card mb-3"><b>{ex.question}</b>
    {(ex.type === "multiple_choice" || ex.type === "true_false") && opts.map((o) => <button key={o} disabled={pending || !!res} className="btn mt-2 flex w-full justify-start text-left" onClick={() => send(o)}>{o}</button>)}
    {multi && <div className="mt-2 space-y-2">{bank.length > 1 && <div className="flex flex-wrap gap-1.5">{bank.map((w) => <span key={w} className="zh rounded-full bg-brand-light px-3 py-1 text-sm text-brand">{w}</span>)}</div>}
      {ex.options.map((o, i) => (<div key={i} className="flex flex-wrap items-center gap-2 rounded-xl bg-brand-light/60 p-2"><span className="zh min-w-0 flex-1 text-base">{o}</span>{bank.length > 1 ? <select aria-label={`Blank ${i + 1}`} className="input w-28" disabled={!!res} value={blanks[i] ?? ""} onChange={(e) => { const n = [...blanks]; n[i] = e.target.value; setBlanks(n); }}><option value="">Choose</option>{bank.map((w) => <option key={w}>{w}</option>)}</select> : <input aria-label={`Blank ${i + 1}`} className="input w-28" disabled={!!res} value={blanks[i] ?? ""} onChange={(e) => { const n = [...blanks]; n[i] = e.target.value; setBlanks(n); }} />}</div>))}
      <button className="btn btn-primary" disabled={pending || !!res || ex.options.some((_, i) => !blanks[i])} onClick={() => send(ex.options.map((_, i) => blanks[i]))}>Check answers</button></div>}
    {ex.type === "fill_blank" && !multi && <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); send(fill); }}><input className="input" value={fill} onChange={(e) => setFill(e.target.value)} disabled={!!res} /><button className="btn btn-primary" disabled={pending || !!res}>Check</button></form>}
    {ex.type === "sentence_order" && <div className="mt-2"><div className="zh mb-2 min-h-12 rounded-xl border border-dashed border-line p-2 text-xl">{picked.map((p, i) => <button key={i} disabled={!!res} className="btn mr-1 px-2 py-1" onClick={() => setPicked(picked.filter((_, j) => j !== i))}>{p}</button>)}</div>
      <div className="flex flex-wrap gap-1">{opts.map((o, i) => <button key={i} disabled={!!res || picked.length >= opts.length} className="btn zh px-3 py-1 text-lg" onClick={() => setPicked([...picked, o])}>{o}</button>)}</div>
      <button className="btn btn-primary mt-3" disabled={pending || !!res || picked.length !== opts.length} onClick={() => send(picked)}>Check order</button></div>}
    {ex.type === "matching" && <div className="mt-2 space-y-2">{pairs.map((p) => <div key={p.left} className="flex items-center gap-2"><span className="zh w-1/2 text-lg">{p.left}</span>
      <select className="input" disabled={!!res} value={map[p.left] ?? ""} onChange={(e) => setMap({ ...map, [p.left]: e.target.value })}><option value="">Choose...</option>{rights.map((r) => <option key={r}>{r}</option>)}</select></div>)}
      <button className="btn btn-primary" disabled={pending || !!res || Object.keys(map).length !== pairs.length || Object.values(map).some((v) => !v)} onClick={() => send(map)}>Check matches</button></div>}
    {!["multiple_choice", "true_false", "fill_blank", "sentence_order", "matching"].includes(ex.type) && <p className="mt-2 text-sm text-muted">This exercise type is not supported yet.</p>}
    {res && ("error" in res ? <p className="mt-2 text-sm">{res.error}</p> : <div className={`mt-3 flex flex-wrap items-center gap-2 rounded-xl p-3 text-sm ${res.correct ? "bg-ok-soft text-ok" : "bg-brand-light"}`}><Icon name={res.correct ? "check" : "x"} size={16} /><b>{res.correct ? "Correct." : "Not quite."}</b>{res.explanation}<button className="btn ml-auto px-3 py-1 text-xs" onClick={reset}>Try again</button></div>)}
  </div>);
}

export default function Workspace(p: { chapterId: string; titleZh: string; titleEn: string; sectionOrder: string[]; extra: any; vocab: Vocab[]; passages: Passage[]; points: Point[]; exercises: Exercise[]; bookmarked: string[]; notes: Record<string, string> }) {
  const summary = p.extra?.summary ?? {}, activities: any[] = p.extra?.activities ?? [];
  const has: Record<string, boolean> = { texts: p.passages.length > 0, language_points: p.points.length > 0, exercises: p.exercises.length > 0, activities: activities.length > 0, summary: true };
  const base = (p.sectionOrder.length ? [...p.sectionOrder] : Object.keys(TAB)).filter((k) => k !== "learning_objectives" && k !== "warm_up" && k !== "vocabulary");
  if (!base.includes("activities")) { const at = base.indexOf("summary"); base.splice(at < 0 ? base.length : at, 0, "activities"); }
  if (!base.includes("texts")) base.unshift("texts");
  base.splice(base.indexOf("texts"), 1); base.unshift("texts");   // the Text section always comes first
  const order = base.filter((k) => TAB[k] && has[k]);
  const tabs: [string, string, string][] = [...order.filter((k) => k !== "summary").map((k) => TAB[k]), ...(p.vocab.length ? [["cards", "Flashcards", "cards"] as [string, string, string]] : []), TAB.summary];
  const [tab, setTab] = useState(tabs.find((t) => t[0] === "texts")?.[0] ?? tabs[0]?.[0] ?? "sum");
  const [wordsOpen, setWordsOpen] = useState(false), [pinyin, setPinyin] = useState(true), [trans, setTrans] = useState(true), [meaning, setMeaning] = useState(true);
  const [marks, setMarks] = useState(new Set(p.bookmarked)), [open, setOpen] = useState<string | null>(null);
  const [done, setDone] = useState<null | { ok: boolean; msg: string }>(null), [pending, start] = useTransition();
  const words = useMemo(() => p.vocab.map((v) => v.word).filter(Boolean).sort((a, b) => b.length - a.length), [p.vocab]);
  const hl = (t: string) => { if (!words.length) return t; const re = new RegExp(`(${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g"); return t.split(re).map((part, i) => words.includes(part) ? <mark key={i} className="rounded bg-brand-light px-0.5 text-inherit">{part}</mark> : part); };

  return (<div className="mx-auto max-w-7xl">
    <div className="mb-3"><a href="/lessons" className="inline-flex items-center gap-1 text-sm text-brand"><Icon name="left" size={14} />All lessons</a><h1 className="zh mt-1 text-2xl font-bold md:text-3xl">{p.titleZh}</h1><p className="text-muted">{p.titleEn}</p></div>

    <div className="sticky top-12 z-20 -mx-3 mb-3 border-b border-line bg-bg/95 px-3 py-1 backdrop-blur md:top-14 md:-mx-8 md:px-8">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <nav aria-label="Lesson sections" className="flex min-w-0 flex-1 gap-0.5 overflow-x-auto">{tabs.map(([k, l, ic]) => (<button key={k} onClick={() => setTab(k)} aria-current={tab === k ? "page" : undefined} className={`flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-xs transition active:scale-95 ${tab === k ? "bg-brand font-medium text-white" : "text-muted hover:bg-brand-light hover:text-ink"}`}><Icon name={ic} size={13} />{l}</button>))}</nav>
        <div className="flex shrink-0 items-center gap-1">
          <button onClick={() => setWordsOpen(!wordsOpen)} aria-pressed={wordsOpen} className={`flex items-center gap-1 rounded-md border border-line px-2 py-0.5 text-[11px] font-medium transition active:scale-95 xl:hidden ${wordsOpen ? "bg-brand text-white" : "bg-surface text-muted"}`}><Icon name="book" size={12} />Words {p.vocab.length}</button>
          <div className="flex gap-0.5 rounded-md border border-line bg-surface p-0.5" role="group" aria-label="Display options"><Toggle on={pinyin} set={setPinyin} label="Pinyin" /><Toggle on={trans} set={setTrans} label="Translation" /><Toggle on={meaning} set={setMeaning} label="Meaning" /></div></div></div></div>

    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="min-w-0">
        {tab === "cards" && p.vocab.length > 0 && <Flashcards vocab={p.vocab} />}

        {tab === "texts" && p.passages.map((ps) => { const speakers: string[] = []; ps.passage_lines.forEach((l) => { const k = l.speaker ?? ""; if (k && !speakers.includes(k)) speakers.push(k); }); const chat = ps.kind === "dialogue" || speakers.length > 0;
          return (<div key={ps.id} className="glass mb-6 rounded-3xl p-4 md:p-6"><div className="mb-4 flex items-center gap-2"><h2 className="text-lg font-semibold">{ps.title}</h2><button className="btn ml-auto" onClick={() => play(ps.audio_path, ps.passage_lines.map((l) => l.chinese).join(""))}><Icon name="play" size={14} />Play all</button></div>
            <div className="space-y-4">{ps.passage_lines.map((l) => { const right = chat && speakers.indexOf(l.speaker ?? "") % 2 === 1; const seg = segments(l);
              return (<div key={l.id} className={`flex items-start gap-3 ${right ? "flex-row-reverse" : ""}`}>
                {chat && <div className="flex w-16 flex-none flex-col items-center gap-0.5"><Avatar gender={l.gender ?? guessGender(l.speaker)} size={44} /><span className="max-w-full truncate text-[10px] text-muted">{l.speaker ?? ""}</span></div>}
                <div className={`max-w-[88%] rounded-2xl border border-line bg-surface px-4 py-3 shadow-sm ${chat ? (right ? "rounded-tr-sm" : "rounded-tl-sm") : "w-full max-w-none"}`}>
                  {seg.parts.map((s, i) => (<div key={i} className={i ? "mt-2" : ""}><button onClick={() => play(l.audio_path && seg.parts.length === 1 ? l.audio_path : null, s.zh)} className="zh text-left text-xl transition hover:text-brand active:scale-[.99]">{hl(s.zh)}</button>
                    {pinyin && s.py && <div className="text-sm text-brand">{s.py}</div>}{trans && s.en && <div className="text-sm text-muted">{s.en}</div>}</div>))}
                  {seg.parts.length === 1 && <>{pinyin && l.pinyin && <div className="text-sm text-brand">{l.pinyin}</div>}{trans && l.translation_en && <div className="text-sm text-muted">{l.translation_en}</div>}</>}
                  {seg.parts.length > 1 && seg.whole && <div className="mt-1 border-t border-line pt-1">{pinyin && l.pinyin && !seg.okPy && <div className="text-sm text-brand">{l.pinyin}</div>}{trans && l.translation_en && !seg.okEn && <div className="text-sm text-muted">{l.translation_en}</div>}</div>}
                  <button aria-label="Listen to this line" className="mt-1 text-muted transition hover:text-brand" onClick={() => play(l.audio_path, l.chinese)}><Icon name="speaker" size={15} /></button></div></div>); })}</div></div>); })}

        {tab === "grammar" && p.points.map((g) => (<div key={g.id} className="card mb-3"><h2 className="font-semibold">{g.title}</h2>{g.structure && <div className="zh my-1 text-brand">{g.structure}</div>}<p className="text-sm text-muted">{g.explanation_en}</p>{g.explanation_bn && <p className="text-sm text-muted">{g.explanation_bn}</p>}
          {g.examples?.length > 0 && <div className="mt-3 space-y-2">{g.examples.map((x, i) => <div key={i} className="rounded-xl bg-brand-light p-2"><div className="zh text-lg">{typeof x === "string" ? x : x.chinese}</div>{typeof x !== "string" && pinyin && x.pinyin && <div className="text-sm text-brand">{x.pinyin}</div>}{typeof x !== "string" && trans && x.translation_en && <div className="text-sm text-muted">{x.translation_en}</div>}</div>)}</div>}
          {g.common_mistakes?.length > 0 && <div className="mt-3"><div className="text-sm font-medium">Common mistakes</div><ul className="mt-1 space-y-1 text-sm">{g.common_mistakes.map((m, i) => <li key={i} className="rounded-xl bg-brand-light p-2">{typeof m === "string" ? m : <><span className="zh text-danger">Wrong: {m.wrong}</span> <span className="zh text-ok">Right: {m.correct}</span>{m.note && <span className="text-muted"> · {m.note}</span>}</>}</li>)}</ul></div>}</div>))}

        {tab === "act" && <div className="space-y-3">{activities.map((a, i) => (<div key={a.id ?? i} className="card"><div className="mb-1 flex items-center gap-2"><h2 className="font-semibold">{a.title}</h2>{a.type && <span className="rounded-full bg-brand-light px-2 py-0.5 text-xs text-brand">{String(a.type).replace("_", " ")}</span>}</div><p className="zh text-lg leading-relaxed">{a.description}</p></div>))}<p className="text-sm text-muted">Practise these with a partner, or write your answer on paper.</p></div>}

        {tab === "ex" && p.exercises.map((ex) => <ExerciseCard key={ex.id} ex={ex} />)}

        {tab === "sum" && <div className="space-y-3">
          {(summary.key_vocabulary?.length > 0 || summary.key_grammar?.length > 0) && <div className="card"><h2 className="mb-2 font-semibold">Key points</h2>{summary.key_vocabulary?.length > 0 && <p className="zh text-lg">{summary.key_vocabulary.map(text).join(" · ")}</p>}{summary.key_grammar?.length > 0 && <ul className="mt-2 list-disc pl-5 text-sm">{summary.key_grammar.map((g: any, i: number) => <li key={i}>{text(g)}</li>)}</ul>}</div>}
          {summary.review_questions?.length > 0 && <div className="card"><h2 className="mb-2 font-semibold">Review questions</h2><ol className="list-decimal pl-5 text-sm">{summary.review_questions.map((q: any, i: number) => <li key={i}>{text(q)}</li>)}</ol></div>}
          <div className="card"><h2 className="font-semibold">Complete this lesson</h2><p className="mt-1 text-sm text-muted">Completion is decided by the server from your exercise results. Opening the lesson is not enough.</p>
            <button disabled={pending} className="btn btn-primary mt-3" onClick={() => start(async () => { const r = await completeChapter(p.chapterId); if ("error" in r) setDone({ ok: false, msg: r.error }); else { if (r.completed) track("chapter_complete"); setDone({ ok: r.completed, msg: r.completed ? `Lesson completed. Score ${r.score_pct}%.` : `Not yet: score ${r.score_pct}% (need ${r.required_pct}%), ${r.unanswered} exercise(s) unanswered.` }); } })}>{pending && <span className="spin" />}Mark lesson complete</button>
            {done && <div role="status" className={`mt-3 flex items-center gap-2 rounded-xl p-3 text-sm ${done.ok ? "bg-ok-soft text-ok" : "bg-brand-light"}`}>{done.ok && <Icon name="trophy" size={16} />}{done.msg}{done.ok && <a href="/student" className="ml-2 underline">Go to dashboard</a>}</div>}</div></div>}
      </div>

      <aside className={`order-first xl:order-last ${wordsOpen ? "" : "max-xl:hidden"}`} aria-label="New words"><div className="glass rounded-2xl p-3 md:rounded-3xl md:p-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:overflow-y-auto">
        <div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">New words</h2><span className="rounded-full bg-brand-light px-2 py-0.5 text-xs text-brand">{p.vocab.length}</span></div>
        <div className="grid grid-cols-3 gap-2">{p.vocab.map((v) => (
          <div key={v.id} role="button" tabIndex={0} data-open={open === v.id} aria-label={`${v.word}, ${v.pinyin}, ${v.meaning_en}. Press to hear it.`}
            onClick={() => { setOpen(open === v.id ? null : v.id); play(v.audio_path, v.word); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); play(v.audio_path, v.word); } }}
            className="wordcard relative grid aspect-square cursor-pointer select-none place-items-center overflow-hidden rounded-2xl border border-line bg-surface p-1 text-center transition hover:shadow-md active:scale-95">
            <span className="zh break-all text-[2rem] leading-tight md:text-4xl">{v.word}</span>
            <div className="back absolute inset-0 flex flex-col items-center justify-center gap-0.5 bg-surface px-1 text-center"><span className="zh text-xl leading-none">{v.word}</span><span className="max-w-full truncate text-sm font-medium text-brand">{v.pinyin}</span><span className="line-clamp-3 text-[11px] leading-tight text-muted">{v.meaning_en}</span></div>
            <button aria-label={marks.has(v.id) ? `Remove bookmark for ${v.word}` : `Bookmark ${v.word}`} aria-pressed={marks.has(v.id)} className={`absolute right-1 top-1 z-10 rounded-full p-1 transition active:scale-90 ${marks.has(v.id) ? "text-brand" : "text-muted hover:text-brand"}`}
              onClick={(e) => { e.stopPropagation(); const flip = (m: Set<string>) => { const n = new Set(m); n.has(v.id) ? n.delete(v.id) : n.add(v.id); return n; }; setMarks(flip); start(async () => { try { await toggleBookmark(v.id); } catch { setMarks(flip); } }); }}><Icon name="bookmark" size={14} className={marks.has(v.id) ? "fill-current" : ""} /></button></div>))}</div>
        {p.vocab.length === 0 && <p className="text-sm text-muted">No words in this lesson yet.</p>}
        <p className="mt-3 text-xs text-muted">Hover a card to see pinyin and meaning. Click it to hear the word.</p></div></aside>
    </div></div>);
}
