"use client";
import { useFormStatus } from "react-dom";
export default function SubmitButton({ children, pendingText, className = "btn btn-primary" }: { children: React.ReactNode; pendingText?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} aria-busy={pending} className={className}>{pending && <span className="spin" aria-hidden />}{pending ? pendingText ?? children : children}</button>;
}
