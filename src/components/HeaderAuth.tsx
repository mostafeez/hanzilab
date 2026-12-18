"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import Icon from "./Icon";
import { hasValidAuthCookie } from "@/lib/auth/cookie";
const PRIVATE = /^\/(student|lessons|lesson|control-center)(\/|$)/;
/** Guests see Log in / Get started. Signed-in people never do: inside the app the header shows nothing extra, elsewhere a Dashboard button. No network request. */
export default function HeaderAuth() {
  const path = usePathname(); const [authed, setAuthed] = useState<boolean | null>(null);
  useEffect(() => { setAuthed(hasValidAuthCookie(document.cookie.split("; ").filter(Boolean).map((c) => { const i = c.indexOf("="); return { name: c.slice(0, i), value: decodeURIComponent(c.slice(i + 1)) }; }))); }, [path]);
  if (PRIVATE.test(path)) return null;
  if (authed === null) return <div className="h-8 w-28" aria-hidden />;
  return authed ? <Link href="/student" className="btn btn-primary"><Icon name="grid" size={15} />Dashboard</Link> : (<><Link href="/login" className="btn">Log in</Link><Link href="/signup" className="btn btn-primary">Get started</Link></>);
}
