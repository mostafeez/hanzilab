import Link from "next/link";
import { signup } from "@/app/auth-actions";
import AuthForm from "@/components/AuthForm";
export const metadata = { title: "Create account", robots: { index: false } };
export default function Page({ searchParams }: { searchParams: { error?: string } }) {
  return <AuthForm title="Create account" action={signup} error={searchParams.error} signup alt={<Link className="text-brand" href="/login">I already have an account</Link>} />;
}
