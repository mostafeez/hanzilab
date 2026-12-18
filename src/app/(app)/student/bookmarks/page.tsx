import { requireUser } from "@/lib/auth/guard";
export const dynamic = "force-dynamic";
export const metadata = { title: "My words" };
export default async function Words() {
  const { sb } = await requireUser();
  const { data } = await sb.from("vocabulary_bookmarks").select("created_at, vocabulary(word, pinyin, meaning_en)").order("created_at", { ascending: false });
  const rows = (data ?? []) as any[];
  return (<><h1 className="mb-4 text-2xl font-bold">My words</h1>
    {rows.length === 0 && <p className="card text-muted">No bookmarks yet. Tap the bookmark icon on a word in any lesson.</p>}
    <div className="grid gap-3 sm:grid-cols-2">{rows.filter((r) => r.vocabulary).map((r, i) => <div key={i} className="card"><div className="zh text-2xl">{r.vocabulary.word}</div><div className="text-sm text-brand">{r.vocabulary.pinyin}</div><div className="text-sm text-muted">{r.vocabulary.meaning_en}</div></div>)}</div></>);
}
