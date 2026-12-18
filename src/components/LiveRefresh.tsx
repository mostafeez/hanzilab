"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
/** Refreshes the page data the moment a matching database change happens (Supabase Realtime). Row-level security still decides what this user may receive. */
export default function LiveRefresh({ table, filter }: { table: string; filter?: string }) {
  const r = useRouter();
  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY; if (!url || !key) return;
    const sb = createBrowserClient(url, key); let t: ReturnType<typeof setTimeout>;
    const ch = sb.channel(`live-${table}-${filter ?? "all"}`).on("postgres_changes", { event: "*", schema: "public", table, ...(filter ? { filter } : {}) }, () => { clearTimeout(t); t = setTimeout(() => r.refresh(), 250); }).subscribe();
    return () => { clearTimeout(t); sb.removeChannel(ch); };
  }, [table, filter, r]);
  return null;
}
