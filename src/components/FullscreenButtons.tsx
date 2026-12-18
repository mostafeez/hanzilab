"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
/** Two quiet icon buttons: enter and leave full screen. Text appears on hover. */
export default function FullscreenButtons() {
  const [fs, setFs] = useState(false);
  useEffect(() => { const f = () => setFs(Boolean(document.fullscreenElement)); document.addEventListener("fullscreenchange", f); f(); return () => document.removeEventListener("fullscreenchange", f); }, []);
  const cls = "tip grid h-7 w-7 place-items-center rounded-md text-muted transition hover:bg-brand-light hover:text-ink disabled:opacity-30 disabled:hover:bg-transparent";
  return (<div className="hidden items-center gap-0.5 sm:flex">
    <button className={cls} disabled={fs} onClick={() => document.documentElement.requestFullscreen?.().catch(() => {})} aria-label="Full screen"><Icon name="fullscreen" size={15} /><span className="tip-text">Full screen</span></button>
    <button className={cls} disabled={!fs} onClick={() => document.fullscreenElement && document.exitFullscreen?.()} aria-label="Exit full screen"><Icon name="exitfs" size={15} /><span className="tip-text">Exit full screen</span></button></div>);
}
