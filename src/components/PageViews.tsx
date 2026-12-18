"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
/** Counts page views for the admin overview. No cookies and no IP addresses are stored. */
export default function PageViews() {
  const path = usePathname();
  useEffect(() => { if (!path || path.startsWith("/control-center")) return; const send = () => { try { navigator.sendBeacon("/api/hit", new Blob([JSON.stringify({ path })], { type: "application/json" })); } catch { /* ignore */ } }; const w = window as any; const id = w.requestIdleCallback ? w.requestIdleCallback(send, { timeout: 4000 }) : setTimeout(send, 2000); return () => (w.cancelIdleCallback ? w.cancelIdleCallback(id) : clearTimeout(id)); }, [path]);
  return null;
}
