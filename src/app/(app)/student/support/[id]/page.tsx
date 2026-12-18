import { notFound } from "next/navigation";
import AutoRefresh from "@/components/AutoRefresh";
import LiveRefresh from "@/components/LiveRefresh";
import { requireUser } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { sendMessage } from "../../actions";
export const dynamic = "force-dynamic";
export default async function Page({ params }: { params: { id: string } }) {
  const { sb } = await requireUser();
  const { data: c } = await sb.from("support_conversations").select("id, subject, status").eq("id", params.id).maybeSingle(); if (!c) notFound();
  await sb.rpc("mark_conversation_read", { p_conv: c.id });
  const { data: msgs } = await sb.from("support_messages").select("id, body, is_staff, created_at").eq("conversation_id", c.id).order("created_at");
  return (<><AutoRefresh seconds={30} /><LiveRefresh table="support_messages" filter={`conversation_id=eq.${c.id}`} /><h1 className="text-2xl font-bold">{c.subject}</h1><p className="mb-4 text-xs text-muted">{c.status} · updates live</p>
    <div className="space-y-2">{(msgs ?? []).map((m) => <div key={m.id} className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${m.is_staff ? "glass" : "ml-auto bg-brand text-white"}`}>{m.body}<div className="mt-1 text-[10px] opacity-70">{new Date(m.created_at).toLocaleString()}</div></div>)}</div>
    <form action={sendMessage} className="mt-4 flex gap-2"><input type="hidden" name="id" value={c.id} /><textarea className="input" name="body" rows={2} required maxLength={4000} placeholder="Write a message" /><SubmitButton pendingText="…">Send</SubmitButton></form></>);
}
