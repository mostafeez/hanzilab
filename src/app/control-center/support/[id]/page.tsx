import { notFound } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import LiveRefresh from "@/components/LiveRefresh";
import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { setConversationStatus, staffReply } from "../../ops-actions";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: { id: string } }) {
  const { sb } = await requirePermission("support.write");
  const { data: c } = await sb.from("support_conversations").select("id, subject, status").eq("id", params.id).maybeSingle(); if (!c) notFound();
  await sb.rpc("mark_conversation_read", { p_conv: c.id });
  const { data: msgs } = await sb.from("support_messages").select("id, body, is_staff, created_at").eq("conversation_id", c.id).order("created_at");
  return (<><AutoRefresh seconds={30} /><LiveRefresh table="support_messages" filter={`conversation_id=eq.${c.id}`} /><div className="mb-4 flex flex-wrap items-center gap-3"><h1 className="mr-auto text-2xl font-bold">{c.subject}</h1>
    {["open", "pending", "resolved"].map((s) => <form key={s} action={setConversationStatus}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value={s} /><button className={`btn px-3 py-1 text-xs ${c.status === s ? "btn-primary" : ""}`}>{s}</button></form>)}</div>
    <div className="space-y-2">{(msgs ?? []).map((m) => <div key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${m.is_staff ? "ml-auto bg-brand text-white" : "glass"}`}>{m.body}<div className="mt-1 text-[10px] opacity-70">{new Date(m.created_at).toLocaleString()}</div></div>)}</div>
    <form action={staffReply} className="mt-4 flex gap-2"><input type="hidden" name="id" value={c.id} /><textarea className="input" name="body" rows={2} required maxLength={4000} placeholder="Reply" /><SubmitButton pendingText="…">Send</SubmitButton></form></>);
}
