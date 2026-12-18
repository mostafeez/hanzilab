"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";
import Icon from "./Icon";
import { ThemeDots } from "./ThemeSwitch";
import { logout } from "@/app/auth-actions";
import SubmitButton from "./SubmitButton";

export type NavItem = { href: string; label: string; icon: string; dot?: boolean };
const active = (path: string, href: string) => (href === "/student" ? path === href : path === href || path.startsWith(href + "/"));

export default function Sidebar({ items, tabs, name, code, avatar, userId }: { items: NavItem[]; tabs: NavItem[]; name: string; code: string; avatar: string | null; userId: string }) {
  const path = usePathname(), router = useRouter(); const [live, setLive] = useState(0);
  useEffect(() => { const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; if (!url || !key) return; const sb = createBrowserClient(url, key);
    const ch = sb.channel(`notif-${userId}`).on("postgres_changes", { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${userId}` }, () => setLive((n) => n + 1)).subscribe(); return () => { sb.removeChannel(ch); }; }, [userId]);   // a new notification lights the dot instantly
  useEffect(() => { if (path.startsWith("/student/notifications")) setLive(0); }, [path]);
  const dotOf = (i: NavItem) => i.dot || (i.href === "/student/notifications" && live > 0);
  const warm = (href: string) => () => router.prefetch(href, { kind: PrefetchKind.FULL });   // load the page data the moment you hover or touch, so the click feels instant
  const toggle = () => { const el = document.documentElement; const on = el.dataset.sb !== "1"; if (on) el.dataset.sb = "1"; else delete el.dataset.sb; try { localStorage.setItem("hl-sb", on ? "1" : "0"); } catch { /* ignore */ } };
  return (<>
    <aside className="sb sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col overflow-x-hidden overflow-y-auto border-r border-line bg-surface/70 p-2.5 backdrop-blur md:flex">
      <div className="mb-2 flex items-center gap-1">
        <Link href="/student/settings" title={name} className="sb-profile flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl bg-brand-light p-2 transition hover:shadow-md">
          {avatar ? <img src={avatar} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" /> : <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand text-base font-semibold text-white">{name.slice(0, 1).toUpperCase()}</span>}
          <span className="sb-label min-w-0"><span className="block truncate text-sm font-semibold leading-tight">{name}</span><span className="block text-[11px] text-muted">{code}</span></span></Link>
        <button onClick={toggle} aria-label="Collapse or expand the sidebar" title="Collapse / expand" className="sb-toggle sb-hide grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition hover:text-brand active:scale-90"><Icon name="chevL" size={15} /></button></div>
      <button onClick={toggle} aria-label="Expand the sidebar" title="Expand" className="sb-toggle mb-2 hidden h-7 w-full place-items-center rounded-lg text-muted hover:text-brand [html[data-sb='1']_&]:grid"><Icon name="chevL" size={15} /></button>
      <nav className="flex flex-1 flex-col gap-0.5" aria-label="Main">
        {items.map((i) => (<div key={i.href}>
          <Link href={i.href} title={i.label} onMouseEnter={warm(i.href)} onTouchStart={warm(i.href)} className="side-link" aria-current={active(path, i.href) ? "page" : undefined}><span className="relative"><Icon name={i.icon} />{dotOf(i) && <span className="absolute -right-0.5 -top-0.5 hidden h-2 w-2 rounded-full bg-danger [html[data-sb='1']_&]:block" />}</span><span className="sb-label flex-1">{i.label}</span>{dotOf(i) && <span className="sb-label h-2 w-2 rounded-full bg-danger" aria-label="unread" />}</Link>
          {i.href === "/student/settings" && <div className="flex items-center gap-2 px-3 py-1.5"><span className="sb-label text-[11px] text-muted">Theme</span><ThemeDots /></div>}</div>))}
      </nav>
      <form action={logout} className="mt-2 border-t border-line pt-2"><SubmitButton className="btn w-full" pendingText="…"><Icon name="logout" size={16} /><span className="sb-label">Log out</span></SubmitButton></form>
    </aside>
    <nav aria-label="Mobile" className="tab-safe fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 px-1 pt-1.5 backdrop-blur md:hidden">
      {tabs.map((i) => (<Link key={i.href} href={i.href} aria-current={active(path, i.href) ? "page" : undefined} onTouchStart={warm(i.href)} className={`relative flex flex-col items-center gap-0.5 rounded-xl py-1 text-[10px] transition active:scale-95 ${active(path, i.href) ? "font-medium text-brand" : "text-muted"}`}><Icon name={i.icon} size={20} />{i.label}{dotOf(i) && <span className="absolute right-[32%] top-0.5 h-2 w-2 rounded-full bg-danger" />}</Link>))}
    </nav>
  </>);
}
