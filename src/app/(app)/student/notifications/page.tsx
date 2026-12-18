import { requireUser, getShell } from "@/lib/auth/guard";
import { fmtDateTime } from "@/lib/format";
import SubmitButton from "@/components/SubmitButton";
import Icon from "@/components/Icon";
import { markAllRead, markRead } from "../actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Notifications" };
export default async function Page() {
  const { sb } = await requireUser(); const tz = (await getShell())?.profile?.timezone;
  const [n, a] = await Promise.all([sb.from("notifications").select("id, title, body, read_at, created_at").order("created_at", { ascending: false }).limit(60), sb.from("announcements").select("id, title, body, publish_at").order("publish_at", { ascending: false }).limit(5)]);
  const unread = (n.data ?? []).filter((x) => !x.read_at).length;
  return (<div className="mx-auto max-w-3xl"><div className="mb-4 flex items-center"><div className="mr-auto"><h1 className="text-2xl font-bold">Notifications</h1><p className="text-sm text-muted">{unread ? `${unread} unread` : "You are all caught up"}</p></div>
    {unread > 0 && <form action={markAllRead}><SubmitButton className="btn" pendingText="…"><Icon name="check" size={16} />Mark all read</SubmitButton></form>}</div>
    {(n.data ?? []).length === 0 && <p className="card text-muted">Nothing here yet.</p>}
    <div className="space-y-2">{(n.data ?? []).map((x) => (<form key={x.id} action={markRead}><input type="hidden" name="id" value={x.id} /><button disabled={!!x.read_at} className={`card flex w-full items-start gap-3 py-3 text-left ${x.read_at ? "opacity-70" : "border-brand"}`}>
      <span className={`mt-1.5 h-2.5 w-2.5 flex-none rounded-full ${x.read_at ? "bg-transparent" : "bg-danger"}`} aria-label={x.read_at ? "Read" : "Unread"} /><span className="min-w-0 flex-1"><b className="block">{x.title}</b>{x.body && <span className="block text-sm text-muted">{x.body}</span>}<span className="mt-1 block text-xs text-muted">{fmtDateTime(x.created_at, tz)}{!x.read_at && " · click to mark as read"}</span></span></button></form>))}</div>
    {(a.data ?? []).length > 0 && <><h2 className="mb-2 mt-8 font-semibold">Announcements</h2><div className="space-y-2">{(a.data ?? []).map((x) => <div key={x.id} className="card py-3"><b>{x.title}</b><p className="text-sm text-muted">{x.body}</p></div>)}</div></>}</div>);
}
