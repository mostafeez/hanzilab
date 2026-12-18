"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
/** Re-fetches the page data every few seconds while the tab is visible (used for live-feeling support chat). */
export default function AutoRefresh({ seconds = 8 }: { seconds?: number }) {
  const r = useRouter();
  useEffect(() => { const t = setInterval(() => { if (document.visibilityState === "visible") r.refresh(); }, seconds * 1000); return () => clearInterval(t); }, [r, seconds]);
  return null;
}
