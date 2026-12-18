import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import Icon from "@/components/Icon";
import Link from "next/link";
import { googleEnabled } from "@/lib/supabase/google";
import { googleOwnConfigured } from "@/lib/google-oauth";
import { cardEnabled } from "@/lib/payments/stripe";
import { pushConfigured } from "@/lib/push";
import { hasServiceKey } from "@/lib/supabase/admin";
import { saveSettings } from "../ops-actions";
export const dynamic = "force-dynamic"; export const metadata = { title: "Site settings" };

export default async function Page({ searchParams }: { searchParams: { ok?: string } }) {
  const { sb } = await requirePermission("settings.read");
  const [{ data }, { data: canWrite }] = await Promise.all([sb.from("platform_settings").select("key, value"), sb.rpc("has_permission", { p_perm: "settings.write" })]);
  const v = (k: string) => { const x = data?.find((r) => r.key === k)?.value; return typeof x === "string" ? x : ""; };
  const on = (k: string, d: boolean) => { const x = data?.find((r) => r.key === k)?.value; return x === undefined ? d : x !== false && x !== "false"; };
  const premium = on("premium_enabled", true); const google = await googleEnabled();
  const Sec = ({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) => <section className="card space-y-3"><h2 className="flex items-center gap-2 font-semibold"><Icon name={icon} />{title}</h2>{children}</section>;
  return (<div className="mx-auto max-w-3xl"><h1 className="mb-1 text-2xl font-bold">Site settings</h1><p className="mb-4 text-sm text-muted">Changes go live within a minute.</p>
    {searchParams.ok && <p role="status" className="mb-4 rounded-xl bg-ok-soft p-3 text-sm text-ok">{searchParams.ok}</p>}
    <form action={saveSettings} className="space-y-5"><fieldset disabled={!canWrite} className="space-y-5">
      <Sec icon="trophy" title="Premium and access"><label className="flex items-start gap-3 rounded-xl bg-brand-light p-3 text-sm"><input type="checkbox" name="premium_enabled" defaultChecked={premium} className="mt-1 h-4 w-4" /><span><b>Premium system is ON</b><span className="block text-muted">Turn this off to make the whole site free: every lesson, exam and resource opens for everyone, and the Premium page disappears from the student sidebar. Existing subscriptions are kept for when you turn it back on.</span></span></label>
        <label className="flex items-start gap-3 rounded-xl bg-brand-light p-3 text-sm"><input type="checkbox" name="maintenance_mode" defaultChecked={on("maintenance_mode", false)} className="mt-1 h-4 w-4" /><span><b>Maintenance mode</b><span className="block text-muted">Visitors and students see a "we'll be right back" page. The admin panel and login stay available.</span></span></label></Sec>
      <Sec icon="card" title="Payments"><p className="text-sm text-muted">Payment methods (logos, QR pictures, instructions and the details students must enter) and promo codes now have their own pages: <Link href="/control-center/payment-methods" className="text-brand">Payment methods</Link> and <Link href="/control-center/promo-codes" className="text-brand">Promo codes</Link>.</p></Sec>
      <Sec icon="link" title="Integrations (set in your hosting environment)"><ul className="space-y-2 text-sm">{[
        ["Card payments (Stripe)", cardEnabled() && Boolean(process.env.STRIPE_WEBHOOK_SECRET) && hasServiceKey(), "Needs STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and the service key. See docs/PAYMENTS_STRIPE.md."],
        ["Push notifications", pushConfigured() && hasServiceKey(), "Needs the VAPID keys and the service key. See docs/PUSH.md."],
        ["Email (Resend)", Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM), "Needs RESEND_API_KEY and MAIL_FROM."],
        ["Google sign-in (built-in flow)", googleOwnConfigured(), "Needs GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET and the service key. See docs/GOOGLE_SIGNIN.md."],
        ["Google sign-in (Supabase provider)", google, "Turn on Google under Authentication, Sign In / Providers in Supabase."],
      ].map(([n, on, how]) => (<li key={String(n)} className="flex gap-3"><span className={`mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ${on ? "bg-ok-soft text-ok" : "bg-brand-light text-muted"}`}><Icon name={on ? "check" : "x"} size={12} /></span><span><b>{String(n)}</b><span className="block text-muted">{on ? "Ready." : String(how)}</span></span></li>))}</ul></Sec>
      <Sec icon="globe" title="Homepage"><label className="block text-sm">Website name<input className="input mt-1" name="site_name" defaultValue={v("site_name")} maxLength={80} /></label><label className="block text-sm">Hero title<input className="input mt-1" name="hero_title" defaultValue={v("hero_title")} maxLength={160} /></label><label className="block text-sm">Hero text<textarea className="input mt-1" name="hero_subtitle" rows={3} defaultValue={v("hero_subtitle")} maxLength={400} /></label><label className="block text-sm">Contact email<input className="input mt-1" name="contact_email" defaultValue={v("contact_email")} maxLength={120} /></label></Sec>
      <Sec icon="search" title="SEO (Google search)"><p className="text-sm text-muted">What Google shows for your homepage. Keep the title under about 60 characters and the description under about 155.</p>
        <label className="block text-sm">Search title<input className="input mt-1" name="seo_title" defaultValue={v("seo_title")} maxLength={70} /></label><label className="block text-sm">Search description<textarea className="input mt-1" name="seo_description" rows={3} defaultValue={v("seo_description")} maxLength={170} /></label></Sec></fieldset>
      {canWrite && <SubmitButton pendingText="Saving…"><Icon name="check" size={15} />Save all settings</SubmitButton>}</form></div>);
}
