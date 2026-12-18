import Link from "next/link";
import { requireUser } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import PasswordFields from "@/components/PasswordFields";
import Icon from "@/components/Icon";
import { ThemeCards } from "@/components/ThemeSwitch";
import PushToggle from "@/components/PushToggle";
import { changePassword, removeAvatar, saveProfile, setTimezone, uploadAvatar } from "./actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Settings" };

export default async function Settings({ searchParams }: { searchParams: { ok?: string; err?: string } }) {
  const { sb, user } = await requireUser();
  const { data: p } = await sb.from("profiles").select("display_name, learning_level, preferred_language, learning_goals, bio, country, theme, avatar_url, student_no, timezone").eq("id", user.id).maybeSingle();
  const zones = [...new Set(["UTC", ...(Intl as any).supportedValuesOf("timeZone")])] as string[];
  const Msg = () => (searchParams.ok || searchParams.err ? <p role="status" className={`rounded-xl p-3 text-sm ${searchParams.ok ? "bg-ok-soft text-ok" : "bg-danger-soft text-danger"}`}>{searchParams.ok ?? searchParams.err}</p> : null);
  return (<div className="mx-auto max-w-3xl space-y-6"><h1 className="text-2xl font-bold">Settings</h1><Msg />
    <section className="card"><h2 className="mb-3 font-semibold">Theme</h2><ThemeCards /><p className="mt-2 text-xs text-muted">Changes instantly. You can also switch from the circles under Settings in the sidebar.</p></section>
    <section className="card"><h2 className="mb-3 font-semibold">Notifications on this device</h2><PushToggle /></section>
    <section className="card"><h2 className="mb-3 font-semibold">Profile picture</h2><div className="flex flex-wrap items-center gap-4">
      {p?.avatar_url ? <img src={p.avatar_url} alt="Your profile" className="h-20 w-20 rounded-full object-cover" /> : <span className="grid h-20 w-20 place-items-center rounded-full bg-brand text-3xl font-semibold text-white">{(p?.display_name ?? "S").slice(0, 1).toUpperCase()}</span>}
      <form action={uploadAvatar} className="flex flex-wrap items-center gap-2"><input className="input w-auto" type="file" name="avatar" accept="image/png,image/jpeg,image/webp" required /><SubmitButton pendingText="Uploading…"><Icon name="upload" size={16} />Upload</SubmitButton></form>
      {p?.avatar_url && <form action={removeAvatar}><SubmitButton className="btn" pendingText="…">Remove</SubmitButton></form>}</div>
      <p className="mt-2 text-xs text-muted">PNG, JPG or WebP up to 2 MB. It appears at the top of your sidebar.</p></section>
    <section className="card"><h2 className="mb-3 font-semibold">Time zone</h2><form action={setTimezone} className="flex flex-wrap gap-2"><select name="timezone" defaultValue={p?.timezone ?? "UTC"} className="input max-w-sm" aria-label="Time zone">{zones.map((z) => <option key={z}>{z}</option>)}</select><SubmitButton pendingText="Saving…">Save time zone</SubmitButton></form><p className="mt-2 text-xs text-muted">Used for the dashboard clock and for dates and times across the site.</p></section>
    <section className="card"><h2 className="mb-3 font-semibold">Profile details</h2><form action={saveProfile} className="grid gap-3 sm:grid-cols-2">
      <label className="block text-sm">Display name<input className="input mt-1" name="display_name" defaultValue={p?.display_name ?? ""} maxLength={60} /></label>
      <label className="block text-sm">Country<input className="input mt-1" name="country" defaultValue={p?.country ?? ""} maxLength={80} /></label>
      <label className="block text-sm">Learning level (1-9)<input className="input mt-1" name="learning_level" type="number" min={1} max={9} defaultValue={p?.learning_level ?? ""} /></label>
      <label className="block text-sm">Explanation language<select className="input mt-1" name="preferred_language" defaultValue={p?.preferred_language ?? "en"}><option value="en">English</option><option value="bn">Bangla</option><option value="zh">Chinese</option></select></label>
      <label className="block text-sm sm:col-span-2">About me<textarea className="input mt-1" name="bio" rows={2} maxLength={500} defaultValue={p?.bio ?? ""} /></label>
      <label className="block text-sm sm:col-span-2">Learning goals<textarea className="input mt-1" name="learning_goals" rows={2} maxLength={500} defaultValue={p?.learning_goals ?? ""} /></label>
      <div className="sm:col-span-2"><SubmitButton pendingText="Saving…">Save changes</SubmitButton></div></form></section>
    <section className="card"><h2 className="mb-3 font-semibold">Account</h2><dl className="mb-4 grid gap-2 text-sm sm:grid-cols-2"><div><dt className="text-muted">Email</dt><dd>{user.email}</dd></div><div><dt className="text-muted">User ID</dt><dd className="font-mono">HL-{String(p?.student_no ?? 0).padStart(5, "0")}</dd></div></dl>
      <form action={changePassword} className="max-w-sm space-y-3"><h3 className="text-sm font-medium">Set a new password</h3><PasswordFields label="New password" /><SubmitButton pendingText="Saving…">Change password</SubmitButton></form>
      <Link href="/forgot-password" className="mt-3 inline-block text-sm text-brand">Forgot it? Reset by email</Link></section></div>);
}
