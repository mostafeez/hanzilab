"use client";
import { useState } from "react";
import Icon from "./Icon";
/** Code field with a one-click random generator. */
export default function PromoCodeInput() {
  const [v, setV] = useState("");
  const gen = () => { const a = new Uint8Array(8); crypto.getRandomValues(a); setV(Array.from(a, (n) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[n % 32]).join("")); };
  return (<label className="block text-sm">Code (or generate one)<span className="mt-1 flex gap-2"><input className="input font-mono uppercase" name="code" value={v} onChange={(e) => setV(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))} maxLength={30} placeholder="SAVE20" /><button type="button" onClick={gen} className="btn shrink-0 px-3"><Icon name="tag" size={15} />Generate</button></span></label>);
}
