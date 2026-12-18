"use client";
import { useEffect, useState, useTransition } from "react";
import { saveThemePref } from "@/app/(app)/student/settings/actions";
export type ThemeName = "light" | "cream" | "dark";
export const THEMES: { id: ThemeName; name: string; bg: string; line: string; brand: string }[] = [
  { id: "light", name: "Light blue", bg: "#FFFFFF", line: "#DCE8F6", brand: "#438FE8" },
  { id: "cream", name: "Cream", bg: "#FFF9E4", line: "#EDD68C", brand: "#B45309" },
  { id: "dark", name: "Dark", bg: "#1E293B", line: "#334155", brand: "#5AA7F5" },
];
/** Changes the theme on the page immediately (no server round trip); saving to the profile happens quietly in the background. */
export function useTheme() {
  const [cur, setCur] = useState<ThemeName>("light"); const [, start] = useTransition();
  useEffect(() => { setCur((document.documentElement.dataset.theme as ThemeName) || "light"); }, []);
  const set = (t: ThemeName) => {
    document.documentElement.dataset.theme = t; setCur(t);
    document.cookie = `hl-theme=${t}; path=/; max-age=31536000; samesite=lax`;
    start(() => { saveThemePref(t).catch(() => {}); });
  };
  return { cur, set };
}
export function ThemeDots({ className = "" }: { className?: string }) {
  const { cur, set } = useTheme();
  return (<div className={`sb-themes flex items-center gap-2 ${className}`} role="radiogroup" aria-label="Theme">{THEMES.map((t) => (
    <button key={t.id} role="radio" aria-checked={cur === t.id} aria-label={`${t.name} theme`} title={t.name} onClick={() => set(t.id)}
      className={`h-5 w-5 rounded-full transition active:scale-90 ${cur === t.id ? "ring-2 ring-brand ring-offset-2 ring-offset-surface" : "hover:scale-110"}`} style={{ background: `linear-gradient(135deg, ${t.bg} 50%, ${t.brand} 50%)`, border: `1px solid ${t.line}` }} />))}</div>);
}
export function ThemeCards() {
  const { cur, set } = useTheme();
  return (<div className="grid gap-3 sm:grid-cols-3">{THEMES.map((t) => (
    <button key={t.id} onClick={() => set(t.id)} aria-pressed={cur === t.id} className={`rounded-2xl p-3 text-left transition active:scale-95 ${cur === t.id ? "ring-2 ring-brand" : ""}`} style={{ background: t.bg, border: `1px ${t.id === "cream" ? "dashed" : "solid"} ${t.line}`, color: t.id === "dark" ? "#E2E8F0" : t.id === "cream" ? "#422A14" : "#172B45" }}>
      <span className="flex items-center justify-between font-medium">{t.name}{cur === t.id && <span aria-hidden>●</span>}</span><span className="mt-2 flex gap-1"><i className="h-3 w-8 rounded" style={{ background: t.brand }} /><i className="h-3 w-4 rounded" style={{ background: t.line }} /></span></button>))}</div>);
}
