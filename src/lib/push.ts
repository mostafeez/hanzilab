import * as wp from "web-push";
const webpush = ((wp as any).default ?? wp) as typeof import("web-push");
import { adminClient, hasServiceKey } from "@/lib/supabase/admin";
export type PushTarget = { user_id: string; endpoint: string; p256dh: string; auth: string };
export type PushPayload = { title: string; body: string; url?: string };
export const pushConfigured = () => Boolean(process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY);
type Sender = (sub: { endpoint: string; keys: { p256dh: string; auth: string } }, payload: string, o: { TTL: number }) => Promise<unknown>;

/** Sends one push per device. Devices that have unsubscribed (404/410) are reported through onGone so they can be removed. */
export async function sendPush(targets: PushTarget[], payload: PushPayload, o: { onGone?: (endpoint: string) => Promise<void>; send?: Sender } = {}) {
  if (!pushConfigured() && !o.send) return { sent: 0, gone: 0, failed: 0 };
  if (!o.send) webpush.setVapidDetails(process.env.VAPID_SUBJECT || process.env.NEXT_PUBLIC_SITE_URL || "mailto:admin@example.com", process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const send: Sender = o.send ?? ((s, p, opt) => webpush.sendNotification(s, p, opt));
  const body = JSON.stringify({ title: payload.title.slice(0, 120), body: payload.body.slice(0, 300), url: payload.url ?? "/student/notifications" }); let sent = 0, gone = 0, failed = 0;
  await Promise.allSettled(targets.map(async (t) => { try { await send({ endpoint: t.endpoint, keys: { p256dh: t.p256dh, auth: t.auth } }, body, { TTL: 86400 }); sent++; }
    catch (e: any) { if (e?.statusCode === 404 || e?.statusCode === 410) { gone++; await o.onGone?.(t.endpoint); } else failed++; } }));
  return { sent, gone, failed };
}
/** Looks up the audience's devices (service role only) and pushes. Never throws: a push problem must not break the page that triggered it. */
export async function pushToAudience(audience: "all" | "free" | "premium" | "user", userId: string | null, payload: PushPayload) {
  if (!pushConfigured() || !hasServiceKey()) return;
  try { const db = adminClient(); const { data } = await db.rpc("push_targets", { p_audience: audience, p_user: userId }); if (!data?.length) return;
    await Promise.race([sendPush(data as PushTarget[], payload, { onGone: async (endpoint) => { await db.from("push_subscriptions").delete().eq("endpoint", endpoint); } }), new Promise((r) => setTimeout(r, 6000))]); } catch { /* ignore */ }
}
