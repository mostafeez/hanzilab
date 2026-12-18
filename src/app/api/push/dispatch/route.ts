import { NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { pushToAudience } from "@/lib/push";
export const dynamic = "force-dynamic";
/** Optional: point a Supabase Database Webhook (table notifications, event INSERT) here and EVERY notification also becomes a push. */
export async function POST(req: Request) {
  const secret = process.env.PUSH_WEBHOOK_SECRET ?? "", got = req.headers.get("x-webhook-secret") ?? "";
  if (!secret || got.length !== secret.length || !timingSafeEqual(Buffer.from(got), Buffer.from(secret))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const r = (await req.json().catch(() => null))?.record; if (!r?.user_id) return NextResponse.json({ ok: true });
  await pushToAudience("user", String(r.user_id), { title: String(r.title ?? "HanziLab"), body: String(r.body ?? "") }); return NextResponse.json({ ok: true });
}
