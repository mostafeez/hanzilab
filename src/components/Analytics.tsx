"use client";
import { useEffect, useState } from "react";
const ID = process.env.NEXT_PUBLIC_GA_ID;
function load() {
  if (!ID || (window as any).gtag) return;
  const s = document.createElement("script"); s.async = true; s.src = `https://www.googletagmanager.com/gtag/js?id=${ID}`; document.head.appendChild(s);
  (window as any).dataLayer = (window as any).dataLayer || []; (window as any).gtag = function () { (window as any).dataLayer.push(arguments); };
  (window as any).gtag("js", new Date()); (window as any).gtag("config", ID, { anonymize_ip: true });
}
/** Loads Google Analytics only after the visitor accepts. Nothing is sent before consent. */
export default function Analytics() {
  const [ask, setAsk] = useState(false);
  useEffect(() => { if (!ID) return; try { const c = localStorage.getItem("hl-consent"); if (c === "yes") load(); else if (!c) setAsk(true); } catch { /* storage blocked */ } }, []);
  if (!ID || !ask) return null;
  const set = (v: string) => { try { localStorage.setItem("hl-consent", v); } catch { /* ignore */ } if (v === "yes") load(); setAsk(false); };
  return (<div role="dialog" aria-label="Cookie consent" className="glass fixed inset-x-3 bottom-20 z-30 mx-auto flex max-w-lg flex-wrap items-center gap-3 rounded-2xl p-4 text-sm md:bottom-4">
    <span className="mr-auto">We use analytics cookies to improve HanziLab. Allow them?</span><button className="btn" onClick={() => set("no")}>No thanks</button><button className="btn btn-primary" onClick={() => set("yes")}>Allow</button></div>);
}
