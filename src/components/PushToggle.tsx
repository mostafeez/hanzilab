"use client";
import { useEffect, useState } from "react";
import Icon from "./Icon";
import { removePushSubscription, savePushSubscription } from "@/app/(app)/student/settings/actions";
const KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const toBytes = (b64: string) => { const p = "=".repeat((4 - (b64.length % 4)) % 4), s = atob((b64 + p).replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (c) => c.charCodeAt(0)); };
/** Turn push notifications on or off for THIS device. */
export default function PushToggle() {
  const [state, setState] = useState<"loading" | "unsupported" | "blocked" | "off" | "on">("loading"), [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  useEffect(() => { (async () => {
    if (!KEY || !("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return setState("unsupported");
    if (Notification.permission === "denied") return setState("blocked");
    const reg = await navigator.serviceWorker.getRegistration("/sw.js"); setState((await reg?.pushManager.getSubscription()) ? "on" : "off"); })().catch(() => setState("unsupported")); }, []);
  const turnOn = async () => { setBusy(true); setMsg(""); try {
    const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
    if ((await Notification.requestPermission()) !== "granted") { setState("blocked"); return; }
    const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(KEY!) });
    const r = await savePushSubscription(sub.toJSON() as never, navigator.userAgent); if (r.ok) setState("on"); else { await sub.unsubscribe(); setMsg("Could not save this device. Please try again."); }
  } catch { setMsg("Could not turn notifications on in this browser."); } finally { setBusy(false); } };
  const turnOff = async () => { setBusy(true); try { const reg = await navigator.serviceWorker.getRegistration("/sw.js"); const sub = await reg?.pushManager.getSubscription(); if (sub) { await removePushSubscription(sub.endpoint); await sub.unsubscribe(); } setState("off"); } finally { setBusy(false); } };
  if (state === "loading") return <div className="skel h-10 w-40" />;
  if (state === "unsupported") return <p className="text-sm text-muted">Push notifications are not available in this browser, or the site owner has not set them up yet.</p>;
  if (state === "blocked") return <p className="text-sm text-muted">Notifications are blocked for this site. Allow them in your browser's site settings, then reload this page.</p>;
  return (<div className="flex flex-wrap items-center gap-3"><button onClick={state === "on" ? turnOff : turnOn} disabled={busy} className={`btn ${state === "on" ? "" : "btn-primary"}`}><Icon name="bell" size={16} />{busy ? "Please wait…" : state === "on" ? "Turn off on this device" : "Turn on notifications"}</button>
    <span className="text-xs text-muted">{state === "on" ? "On: you will get alerts for approvals, replies and announcements." : "Get alerts even when HanziLab is closed."}</span>{msg && <span role="alert" className="text-xs text-danger">{msg}</span>}</div>);
}
