import { requirePermission } from "@/lib/auth/guard";
import SubmitButton from "@/components/SubmitButton";
import Icon from "@/components/Icon";
import { sendNotification } from "../ops-actions";
export const metadata = { title: "Send notification" };
const AUD = [["all", "Everyone", "users"], ["free", "Free users", "user"], ["premium", "Premium users", "trophy"], ["user", "One user", "search"]];
export default async function Page({ searchParams }: { searchParams: { msg?: string } }) {
  await requirePermission("notifications.write");
  return (<div className="mx-auto max-w-2xl"><h1 className="mb-1 text-2xl font-bold">Send notification</h1><p className="mb-4 text-sm text-muted">Appears in each student's bell with an unread dot until they open it. In-app only; email and push are not connected.</p>
    {searchParams.msg && <p role="status" className="mb-4 rounded-xl bg-brand-light p-3 text-sm">{searchParams.msg}</p>}
    <form action={sendNotification} className="card space-y-4">
      <fieldset><legend className="mb-2 text-sm font-medium">Send to</legend><div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{AUD.map(([v, l, i], n) => (<label key={v} className="flex cursor-pointer items-center gap-2 rounded-xl border border-line bg-surface p-2.5 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-light"><input type="radio" name="audience" value={v} defaultChecked={n === 0} className="sr-only" /><Icon name={i} size={16} className="text-brand" />{l}</label>))}</div></fieldset>
      <label className="block text-sm">User (only for "One user"): ID, email or name<input className="input mt-1" name="user" placeholder="HL-000012 or student@email.com" /></label>
      <label className="block text-sm">Title<input className="input mt-1" name="title" required maxLength={200} /></label>
      <label className="block text-sm">Message<textarea className="input mt-1" name="body" rows={4} maxLength={2000} /></label>
      <SubmitButton pendingText="Sending…"><Icon name="bell" size={16} />Send notification</SubmitButton></form></div>);
}
