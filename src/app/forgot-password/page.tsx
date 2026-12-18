import Link from "next/link";
import { requestReset } from "@/app/auth-actions";
import SubmitButton from "@/components/SubmitButton";
export const metadata = { title: "Reset password", robots: { index: false } };
export default function Page({ searchParams }: { searchParams: { error?: string } }) {
  return (<section className="flex min-h-[70vh] items-center justify-center px-4"><div className="glass w-full max-w-sm rounded-3xl p-7"><h1 className="mb-4 text-2xl font-bold">Reset password</h1>
    {searchParams.error && <p role="status" className="mb-3 rounded-xl bg-brand-light p-3 text-sm">{searchParams.error}</p>}
    <form action={requestReset} className="space-y-3"><label className="block text-sm">Email<input className="input mt-1" name="email" type="email" required autoComplete="email" /></label><SubmitButton className="btn btn-primary w-full py-3" pendingText="Sending…">Send reset link</SubmitButton></form>
    <p className="mt-4 text-sm"><Link className="text-brand" href="/login">Back to login</Link></p></div></section>);
}
