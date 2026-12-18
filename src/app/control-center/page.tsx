import Link from "next/link";
import { requirePermission } from "@/lib/auth/guard";
import Icon from "@/components/Icon";
import Clock from "@/components/Clock";
import { money } from "@/lib/format";
export const dynamic = "force-dynamic"; export const metadata = { title: "Master dashboard" };

function Bars({ data, label }: { data: { day: string; v: number }[]; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.v));
  return (<div><div className="flex h-32 items-end gap-1" role="img" aria-label={label}>{data.map((d) => (<div key={d.day} className="group relative flex-1"><div className="w-full rounded-t bg-gradient-to-t from-brand to-accent transition-all" style={{ height: `${Math.max(3, (d.v / max) * 100)}%` }} /><span className="pointer-events-none absolute -top-6 left-1/2 hidden -translate-x-1/2 whitespace-nowrap rounded bg-ink px-1.5 py-0.5 text-[10px] text-bg group-hover:block">{d.day.slice(5)}: {d.v}</span></div>))}</div>
    <div className="mt-1 flex justify-between text-[10px] text-muted"><span>{data[0]?.day.slice(5)}</span><span>{data[data.length - 1]?.day.slice(5)}</span></div></div>);
}

export default async function Overview() {
  const { sb } = await requirePermission("content.read");
  const { data: s, error } = await sb.rpc("site_stats");
  const { data: log } = await sb.from("admin_audit_logs").select("action, target_id, created_at").order("created_at", { ascending: false }).limit(6);
  if (error || !s) return (<><h1 className="mb-2 text-2xl font-bold">Master dashboard</h1><p className="card text-muted">Site statistics need the users.read permission and the latest database migration (0004).</p></>);
  const cards: [string, number | string, string, string][] = [
    ["Registered users", s.users_total, "users", `${s.new_7d} new this week`], ["Active today", s.active_1d, "flame", "Logged-in users with a page view"], ["Active 7 days", s.active_7d, "chart", `${s.active_30d} in 30 days`], ["New (30 days)", s.new_30d, "plus", "Signups"],
    ["Premium users", s.premium, "trophy", `${s.users_total ? Math.round((s.premium / s.users_total) * 100) : 0}% of users`], ["Page views today", s.views_today, "eye", `${s.views_30d} in 30 days`], ["Pending payments", s.pending_payments, "card", `${s.unseen_payments} not opened yet`], ["Open support chats", s.open_support, "chat", "Not resolved"],
    ["Published lessons", s.chapters_published, "layers", `${s.chapters_total} in total`], ["Answers (7 days)", s.attempts_7d, "pencil", "Exercise attempts"], ["Exam attempts (7 days)", s.exam_attempts_7d, "timer", "Mock exams started"], ["Subscriptions expiring", s.expiring_7d, "clock", "Within 7 days"],
  ];
  const quick = [["/control-center/users", "Users", "users"], ["/control-center/import", "Import lesson", "upload"], ["/control-center/notifications", "Send notification", "bell"], ["/control-center/announcements", "Announcements", "news"], ["/control-center/payments", "Payments", "card"], ["/control-center/support", "Support", "chat"], ["/control-center/exams", "Mock exams", "timer"], ["/control-center/settings", "Site settings", "sliders"]];
  const attention: [string, number, string, string][] = [["Payments to review", s.pending_payments, "/control-center/payments", "card"], ["Open support chats", s.open_support, "/control-center/support", "chat"], ["Subscriptions expiring soon", s.expiring_7d, "/control-center/subscriptions", "clock"], ["Suspended accounts", s.users_suspended, "/control-center/users?status=suspended", "shield"]];
  return (<div className="mx-auto max-w-7xl space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-bold">Master dashboard</h1><p className="text-sm text-muted">Live overview of the whole site.</p></div><Clock /></div>
    <div className="grid gap-4 lg:grid-cols-3">
      <section className="card lg:col-span-2"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="flame" />Needs your attention</h2><div className="grid gap-2 sm:grid-cols-2">{attention.map(([l, n, h, i]) => (<Link key={l} href={h} className="flex items-center gap-3 rounded-xl bg-brand-light p-3 text-sm transition hover:-translate-y-0.5 active:scale-95"><Icon name={i} className="text-brand" /><span className="flex-1">{l}</span>{n > 0 ? <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-semibold text-white">{n}</span> : <Icon name="check" size={16} className="text-ok" />}</Link>))}</div></section>
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="trophy" />Revenue (approved)</h2>{s.revenue.length === 0 ? <p className="text-sm text-muted">No approved payments yet.</p> : s.revenue.map((r: any) => <div key={r.currency} className="mb-2"><div className="text-2xl font-bold">{money(r.total_cents, r.currency)}</div><div className="text-xs text-muted">{money(r.last_30d_cents ?? 0, r.currency)} in the last 30 days</div></div>)}
        <form action="/control-center/users" className="mt-3 flex gap-1 border-t border-line pt-3"><input className="input py-1.5" name="q" placeholder="Find a user: name, ID, email" /><button className="btn px-3" aria-label="Search users"><Icon name="search" size={15} /></button></form></section></div>
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([l, v, i, sub]) => (<div key={l} className="card flex items-start gap-3 p-4"><span className="grid h-10 w-10 flex-none place-items-center rounded-xl bg-brand-light text-brand"><Icon name={i} /></span><div className="min-w-0"><div className="text-2xl font-bold leading-tight">{v}</div><div className="truncate text-sm">{l}</div><div className="truncate text-xs text-muted">{sub}</div></div></div>))}</div>
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="eye" />Visitor analysis: page views, last 14 days</h2><Bars label="Page views per day" data={s.views_14d.map((d: any) => ({ day: d.day, v: d.views }))} /><p className="mt-2 text-xs text-muted">Counts page views only. No cookies or IP addresses are stored. Logged-in visitors count as active users.</p></section>
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="users" />New signups, last 14 days</h2><Bars label="Signups per day" data={s.signups_14d.map((d: any) => ({ day: d.day, v: d.count }))} /></section>
    </div>
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="chart" />Top pages (30 days)</h2>{s.top_paths.length === 0 ? <p className="text-sm text-muted">No page views recorded yet.</p> : <ol className="space-y-1.5 text-sm">{s.top_paths.map((t: any) => <li key={t.path} className="flex justify-between gap-2"><span className="truncate font-mono text-xs">{t.path}</span><b>{t.views}</b></li>)}</ol>}</section>
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="link" />Quick access</h2><div className="grid grid-cols-2 gap-2">{quick.map(([h, l, i]) => <Link key={h} href={h} className="flex items-center gap-2 rounded-xl bg-brand-light p-2.5 text-sm transition hover:-translate-y-0.5 active:scale-95"><Icon name={i} size={16} className="text-brand" />{l}</Link>)}</div></section>
      <section className="card"><h2 className="mb-3 flex items-center gap-2 font-semibold"><Icon name="shield" />Recent activity</h2>{(log ?? []).length === 0 ? <p className="text-sm text-muted">No activity yet.</p> : <ul className="space-y-1.5 text-sm">{(log ?? []).map((l, i) => <li key={i} className="flex justify-between gap-2"><span className="truncate">{l.action}</span><span className="shrink-0 text-xs text-muted">{new Date(l.created_at).toLocaleDateString()}</span></li>)}</ul>}</section>
    </div></div>);
}
