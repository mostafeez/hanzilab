import { updatePassword } from "@/app/auth-actions";
import SubmitButton from "@/components/SubmitButton";
import PasswordFields from "@/components/PasswordFields";
import { requireUser } from "@/lib/auth/guard";
export const metadata = { title: "New password", robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: { error?: string } }) {
  await requireUser();
  return (<section className="flex min-h-[70vh] items-center justify-center px-4"><div className="glass w-full max-w-sm rounded-3xl p-7"><h1 className="mb-4 text-2xl font-bold">Choose a new password</h1>
    {searchParams.error && <p role="alert" className="mb-3 rounded-xl bg-brand-light p-3 text-sm">{searchParams.error}</p>}
    <form action={updatePassword} className="space-y-3"><PasswordFields label="New password" /><SubmitButton className="btn btn-primary w-full py-3" pendingText="Saving…">Save password</SubmitButton></form></div></section>);
}
