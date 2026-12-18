"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { cookies, headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { rateLimit } from "@/lib/rate-limit";
const ip = () => headers().get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";

const creds = z.object({ email: z.string().email().max(254), password: z.string().min(8).max(72) });
const pw = z.string().min(8).max(72);
const back = (page: string, msg: string): never => redirect(`/${page}?error=${encodeURIComponent(msg)}`);
const safeNext = (n: FormDataEntryValue | null) => (typeof n === "string" && n.startsWith("/") && !n.startsWith("//") ? n : "/student");

export async function login(form: FormData) {
  if (!rateLimit(`login:${ip()}`, 10)) back("login", "Too many attempts. Please wait a minute.");
  const p = creds.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!p.success) back("login", "Enter a valid email and a password of at least 8 characters.");
  const sb = createClient(); const { data: auth, error } = await sb.auth.signInWithPassword(p.data!);
  if (error) back("login", "Email or password is incorrect.");
  redirect(safeNext(form.get("next")));
}

export async function signup(form: FormData) {
  if (!rateLimit(`signup:${ip()}`, 5, 600_000)) back("signup", "Too many attempts. Please try again later.");
  const p = creds.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!p.success) back("signup", "Enter a valid email and a password of 8-72 characters.");
  if (form.get("password") !== form.get("confirm")) back("signup", "The two passwords do not match.");
  const { error } = await createClient().auth.signUp({ ...p.data!, options: { emailRedirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/auth/callback?next=/student` } });
  if (error) back("signup", "Could not create the account. Try a different email.");
  redirect("/login?error=" + encodeURIComponent("Check your email to verify your account, then log in."));
}

export async function logout() {
  await createClient().auth.signOut();
  redirect("/");
}

export async function requestReset(form: FormData) {
  if (!rateLimit(`reset:${ip()}`, 5, 600_000)) back("forgot-password", "Too many requests. Please try again later.");
  const e = z.string().email().safeParse(form.get("email"));
  if (e.success) await createClient().auth.resetPasswordForEmail(e.data, { redirectTo: `${process.env.NEXT_PUBLIC_SITE_URL ?? ""}/auth/callback?next=/reset-password` });
  back("forgot-password", "If that email has an account, a reset link is on its way.");   // same answer either way: no account enumeration
}

export async function updatePassword(form: FormData) {
  const p = pw.safeParse(form.get("password"));
  if (!p.success) back("reset-password", "Use a password of 8-72 characters.");
  if (form.get("password") !== form.get("confirm")) back("reset-password", "The two passwords do not match.");
  const { error } = await createClient().auth.updateUser({ password: p.data! });
  if (error) back("reset-password", "Could not update the password. Open the link from your email again.");
  redirect("/student");
}

export async function googleLogin() {
  const { googleOwnConfigured } = await import("@/lib/google-oauth"); const { requestOrigin } = await import("@/lib/origin");
  if (googleOwnConfigured()) redirect("/auth/google/start?next=/student");   // our own Google flow: works without Supabase's Google provider
  const site = requestOrigin(headers());
  const { googleEnabled } = await import("@/lib/supabase/google");
  if (!(await googleEnabled())) back("login", "Google sign-in is not set up for this site yet. Please use email and password. (Site owner: see docs/GOOGLE_SIGNIN.md.)");
  const { data, error } = await createClient().auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${site}/auth/callback?next=/student`, queryParams: { prompt: "select_account" } } });
  if (data?.url) redirect(data.url);
  back("login", error ? "Google sign-in could not start. Please try again." : "Google sign-in is not available right now. Use email and password.");
}
