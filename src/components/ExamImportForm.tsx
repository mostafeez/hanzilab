"use client";
import { useState, useTransition } from "react";
import { importExam } from "@/app/control-center/ops-actions";
export default function ExamImportForm() {
  const [raw, setRaw] = useState(""), [publish, setPublish] = useState(false), [res, setRes] = useState<Awaited<ReturnType<typeof importExam>> | null>(null), [pending, start] = useTransition();
  return (<div className="card space-y-3">
    <label className="block text-sm">Exam JSON file<input className="input mt-1" type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; setRes(null); setRaw(f ? await f.text() : ""); }} /></label>
    <label className="block text-sm"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} /> Publish immediately</label>
    <button className="btn btn-primary" disabled={!raw || pending} onClick={() => start(async () => setRes(await importExam(raw, publish)))}>{pending && <span className="spin" />}Import exam</button>
    {res && <div role="status" className="text-sm">{res.message}{res.errors && <ul className="mt-1 list-disc pl-5">{res.errors.slice(0, 15).map((e, i) => <li key={i}><code>{e.path || "file"}</code>: {e.message}</li>)}</ul>}</div>}
  </div>);
}
