import SubmitButton from "./SubmitButton";
import PasswordFields from "./PasswordFields";
import Link from "next/link";
import { googleLogin } from "@/app/auth-actions";
export default function AuthForm({ title, action, error, next, alt, signup }: { title: string; action: (f: FormData) => Promise<void>; error?: string; next?: string; alt: React.ReactNode; signup?: boolean }) {
  return (
    <section className="relative flex min-h-[80vh] items-center justify-center overflow-hidden px-4 py-12">
      <div className="blob -left-10 top-10 h-64 w-64" /><div className="blob -right-10 bottom-0 h-72 w-72" />
      <div className="glass relative w-full max-w-sm rounded-3xl p-7">
        <Link href="/" className="mb-5 flex items-center gap-2 font-bold"><span className="zh grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-brand to-accent text-xl text-white">汉</span>Hanzi<span className="-ml-1.5 text-brand">Lab</span></Link>
        <h1 className="mb-4 text-2xl font-bold">{title}</h1>
        {error && <p role="alert" className="mb-3 rounded-xl bg-brand-light p-3 text-sm">{error}</p>}
        <form action={googleLogin}><SubmitButton className="btn w-full py-3" pendingText="Opening Google…"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.5 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/><path fill="#FBBC05" d="M10.4 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.4 2.3-6.3 0-11.7-4.2-13.6-9.9l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>Continue with Google</SubmitButton></form>
        <div className="my-4 flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or use email<span className="h-px flex-1 bg-line" /></div>
        <form action={action} className="space-y-3">
          <input type="hidden" name="next" value={next ?? ""} />
          <label className="block text-sm">Email<input className="input mt-1" name="email" type="email" required autoComplete="email" inputMode="email" /></label>
          {signup ? <PasswordFields /> : <label className="block text-sm">Password<input className="input mt-1" name="password" type="password" required minLength={8} autoComplete="current-password" /></label>}
          <SubmitButton className="btn btn-primary w-full py-3" pendingText="Please wait…">{title}</SubmitButton>
        </form>
        <p className="mt-4 text-sm">{alt}</p>
      </div>
    </section>
  );
}
