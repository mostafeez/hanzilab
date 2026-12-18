export const dynamic = "force-dynamic";
import { NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth/guard";
export async function GET(_: Request, { params }: { params: { id: string } }) {
  const { sb } = await requirePermission("content.read");
  const { data: ch } = await sb.from("chapters").select("content_key").eq("id", params.id).maybeSingle();
  const { data } = await sb.from("chapter_versions").select("payload").eq("chapter_id", params.id).order("version", { ascending: false }).limit(1).maybeSingle();
  if (!ch || !data) return NextResponse.json({ error: "No saved version" }, { status: 404 });
  return new NextResponse(JSON.stringify(data.payload, null, 2), { headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="${ch.content_key}.json"` } });
}
