import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import { openConversation } from "../actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Support" };
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  const { sb } = await requireUser();
  const { data } = await sb.from("support_conversations").select("id, subject, status, user_unread, last_message_at").order("last_message_at", { ascending: false });
  return (<><h1 className="mb-4 text-2xl font-bold">Support</h1>{searchParams.msg && <p role="status" className="mb-3 rounded-xl bg-brand-light p-3 text-sm">{searchParams.msg}</p>}
    <form action={openConversation} className="card mb-5 space-y-3"><input className="input" name="subject" placeholder="Subject" required maxLength={200} /><textarea className="input" name="body" rows={3} placeholder="How can we help?" required maxLength={4000} /><SubmitButton pendingText="Sending…">Start conversation</SubmitButton></form>
    <div className="space-y-2">{(data ?? []).map((c) => <Link key={c.id} href={`/student/support/${c.id}`} className="card flex items-center gap-3 py-3"><span className="mr-auto font-medium">{c.subject}</span>{c.user_unread > 0 && <span className="rounded-full bg-brand px-2 text-xs text-white">{c.user_unread}</span>}<span className="text-xs text-muted">{c.status}</span></Link>)}</div></>);
}
