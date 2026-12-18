import { cache } from "react";
import { redirect, notFound } from "next/navigation";
import { createClient, isConfigured } from "@/lib/supabase/server";
import { verifyAccessToken } from "./jwt";

export type AuthUser = { id: string; email?: string };

/** Who is logged in. The access token is verified locally (fast); only if that is impossible do we ask Supabase Auth. One lookup per request. */
export const getAuth = cache(async () => {
  const sb = createClient();
  const { data: { session } } = await sb.auth.getSession();   // reads the cookie, no network unless the token expired
  if (session?.access_token) {
    const v = await verifyAccessToken(session.access_token, { url: process.env.NEXT_PUBLIC_SUPABASE_URL!, secret: process.env.SUPABASE_JWT_SECRET });
    if (v) return { sb, user: { id: v.sub, email: v.email } as AuthUser };
  }
  const { data: { user } } = await sb.auth.getUser();
  return { sb, user: user ? ({ id: user.id, email: user.email } as AuthUser) : null };
});

/** All of a user's permissions in ONE database call, remembered for 30 s per server instance. The database still enforces every real read and write itself. */
const permMemo = new Map<string, { set: Set<string>; at: number }>();
const getPerms = cache(async (): Promise<Set<string>> => {
  const { sb, user } = await getAuth(); if (!user) return new Set();
  const hit = permMemo.get(user.id); if (hit && Date.now() - hit.at < 30_000) return hit.set;
  const { data, error } = await sb.rpc("my_permissions");
  const set = new Set<string>(!error && Array.isArray(data) ? (data as string[]) : []);
  if (error) for (const p of ["content.read", "content.write", "content.publish", "users.read", "users.write", "roles.write", "payments.read", "payments.write", "support.write", "settings.read", "settings.write", "notifications.write", "announcements.write", "resources.write", "audit.read"]) { if ((await sb.rpc("has_permission", { p_perm: p })).data === true) set.add(p); }   // older database without migration 0008
  if (permMemo.size > 2000) permMemo.clear(); permMemo.set(user.id, { set, at: Date.now() }); return set;
});
export const hasPerm = cache(async (perm: string) => { const s = await getPerms(); return s.has("*") || s.has(perm); });

/** Sidebar / header data in one go (one set of parallel queries per request). */
export const getShell = cache(async () => {
  const { sb, user } = await getAuth();
  if (!user) return null;
  const [profile, unread, staff] = await Promise.all([
    sb.from("profiles").select("display_name, avatar_url, student_no, timezone").eq("id", user.id).maybeSingle(),
    sb.from("notifications").select("id", { count: "exact", head: true }).is("read_at", null), hasPerm("content.read"),
  ]);
  return { user, profile: profile.data, unread: unread.count ?? 0, staff };
});

export async function requireUser() {
  if (!isConfigured()) notFound();
  const { sb, user } = await getAuth();
  if (!user) redirect("/login");
  return { sb, user };
}

/** Server-side permission check against the database (role_permissions). Middleware is not relied on for this. */
export async function requirePermission(perm: string) {
  const ctx = await requireUser();
  if (!(await hasPerm(perm))) notFound();
  return ctx;
}
