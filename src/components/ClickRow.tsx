"use client";
import { useRouter } from "next/navigation";
/** A table row that opens its detail page when clicked anywhere (links, buttons and inputs inside still work normally). */
export default function ClickRow({ href, children, className = "" }: { href: string; children: React.ReactNode; className?: string }) {
  const r = useRouter();
  return <tr tabIndex={0} className={`cursor-pointer transition hover:bg-brand-light/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand ${className}`}
    onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button,input,select,form")) r.push(href); }} onKeyDown={(e) => { if (e.key === "Enter") r.push(href); }}>{children}</tr>;
}
