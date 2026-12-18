import Link from "next/link";
import AutoRefresh from "@/components/AutoRefresh";
import LiveRefresh from "@/components/LiveRefresh";
import { requirePermission } from "@/lib/auth/guard";
export const dynamic = "force-dynamic"; export const metadata = { title: "Support" };
export default async function Page({ searchParams }: { searchParams: { q?: string; status?: string } }) {
  const { sb } = await requirePermission("support.write");
  let q = sb.from("support_conversations").select("id, subject, status, staff_unread, last_message_at").order("last_message_at", { ascending: false }).limit(100);
  if (searchParams.status) q = q.eq("status", searchParams.status); if (searchParams.q) q = q.ilike("subject", `%${searchParams.q.replace(/[%_]/g, "")}%`);
  const { data } = await q;
  return (<><AutoRefresh seconds={30} /><LiveRefresh table="support_conversations" /><h1 className="mb-4 text-2xl font-bold">Support inbox</h1>
    <form className="mb-4 flex flex-wrap gap-2"><input className="input w-auto" name="q" placeholder="Search subject" defaultValue={searchParams.q} /><select className="input w-auto" name="status" defaultValue={searchParams.status ?? ""}><option value="">All</option><option value="open">Open</option><option value="pending">Pending</option><option value="resolved">Resolved</option></select><button className="btn">Filter</button></form>
    {(data ?? []).length === 0 && <p className="card text-muted">No conversations.</p>}
    <div className="space-y-2">{(data ?? []).map((c) => <Link key={c.id} href={`/control-center/support/${c.id}`} className="card flex items-center gap-3 py-3"><span className="mr-auto font-medium">{c.subject}</span>{c.staff_unread > 0 && <span className="rounded-full bg-brand px-2 text-xs text-white">{c.staff_unread}</span>}<span className="text-xs text-muted">{c.status} · {new Date(c.last_message_at).toLocaleString()}</span></Link>)}</div></>);
}
