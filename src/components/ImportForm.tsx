"use client";
import { useState, useTransition } from "react";
import { importChapter, validateChapter, type ValidateResult } from "@/app/control-center/actions";

export default function ImportForm() {
  const [raw, setRaw] = useState(""), [res, setRes] = useState<ValidateResult | null>(null), [msg, setMsg] = useState("");
  const [publish, setPublish] = useState(false), [overwrite, setOverwrite] = useState(false), [pending, start] = useTransition();
  return (
    <div className="card space-y-3">
      <label className="block text-sm">Chapter JSON file (max 5 MB)
        <input className="input mt-1" type="file" accept="application/json,.json" onChange={async (e) => {
          const f = e.target.files?.[0]; setMsg(""); setRes(null); if (!f) return;
          const text = await f.text(); setRaw(text); start(async () => setRes(await validateChapter(text)));
        }} /></label>
      {res && !res.ok && <ul role="alert" className="list-disc pl-5 text-sm">{res.errors.slice(0, 20).map((e, i) => <li key={i}><code>{e.path || "file"}</code>: {e.message}</li>)}</ul>}
      {res?.ok && <>
        <p className="text-sm"><b>{res.title}</b> ({res.id}): {res.summary.vocabulary} words, {res.summary.texts} texts, {res.summary.dialogues} dialogues, {res.summary.grammar} grammar points, {res.summary.exercises} exercises.</p>
        <label className="block text-sm"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish immediately (otherwise saved as draft)</label>
        <label className="block text-sm"><input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> I confirm overwriting published content</label>
        <button className="btn btn-primary" disabled={pending} onClick={() => start(async () => { const r = await importChapter(raw, publish, overwrite); setMsg(r.message); })}>Import</button>
      </>}
      {msg && <p role="status" className="text-sm">{msg}</p>}
    </div>
  );
}
