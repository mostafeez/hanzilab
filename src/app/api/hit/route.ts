import { NextResponse, type NextRequest } from "next/server";
import { createClient, isConfigured } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
export async function POST(req: NextRequest) {
  if (!isConfigured() || !rateLimit(`hit:${req.headers.get("x-forwarded-for") ?? "local"}`, 120)) return new NextResponse(null, { status: 204 });
  try { const { path } = await req.json(); if (typeof path === "string") await createClient().rpc("log_visit", { p_path: path }); } catch { /* ignore */ }
  return new NextResponse(null, { status: 204 });
}
