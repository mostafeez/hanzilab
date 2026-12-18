import Link from "next/link";
import { login } from "@/app/auth-actions";
import AuthForm from "@/components/AuthForm";
export const metadata = { title: "Log in", robots: { index: false } };
export default function Page({ searchParams }: { searchParams: { error?: string; next?: string } }) {
  return <AuthForm title="Log in" action={login} error={searchParams.error} next={searchParams.next} alt={<><Link className="text-brand" href="/signup">Create an account</Link> · <Link className="text-brand" href="/forgot-password">Forgot password?</Link></>} />;
}
