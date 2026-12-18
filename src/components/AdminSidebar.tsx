"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
export type AdminGroup = { title: string; items: { href: string; label: string; icon: string; badge?: number }[] };
const on = (p: string, h: string) => (h === "/control-center" ? p === h : p === h || p.startsWith(h + "/"));
export default function AdminSidebar({ groups }: { groups: AdminGroup[] }) {
  const path = usePathname(); const flat = groups.flatMap((g) => g.items);
  return (<>
    <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-64 shrink-0 overflow-y-auto border-r border-line bg-surface/70 p-3 backdrop-blur md:block">
      <div className="mb-3 flex items-center gap-2 rounded-2xl bg-brand-light p-3 text-brand"><Icon name="shield" /><span className="text-sm font-semibold">Admin panel</span></div>
      {groups.map((g) => (<div key={g.title} className="mb-3"><div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{g.title}</div>
        {g.items.map((i) => (<Link key={i.href} href={i.href} className="side-link" aria-current={on(path, i.href) ? "page" : undefined}><Icon name={i.icon} /><span className="flex-1">{i.label}</span>{!!i.badge && <span className="rounded-full bg-danger px-1.5 text-[10px] font-semibold text-white">{i.badge}</span>}</Link>))}</div>))}
      <Link href="/student" className="side-link mt-2 border-t border-line pt-3"><Icon name="left" />Student view</Link>
    </aside>
    <nav aria-label="Admin sections" className="sticky top-12 z-20 flex gap-1 overflow-x-auto border-b border-line bg-surface/90 px-3 py-2 backdrop-blur md:hidden">{flat.map((i) => (<Link key={i.href} href={i.href} aria-current={on(path, i.href) ? "page" : undefined} className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm ${on(path, i.href) ? "bg-brand text-white" : "text-muted"}`}><Icon name={i.icon} size={15} />{i.label}{!!i.badge && <span className="rounded-full bg-danger px-1.5 text-[10px] text-white">{i.badge}</span>}</Link>))}</nav>
  </>);
}
