"use client";
import { useState } from "react";
import Icon from "./Icon";
/** Password + confirm password with show/hide and a live match hint. The server checks again. */
export default function PasswordFields({ label = "Password", autoComplete = "new-password" }: { label?: string; autoComplete?: string }) {
  const [a, setA] = useState(""), [b, setB] = useState(""), [show, setShow] = useState(false);
  const ok = a.length >= 8, match = b.length > 0 && a === b;
  return (<>
    <label className="block text-sm">{label}<span className="relative mt-1 block"><input className="input pr-10" name="password" type={show ? "text" : "password"} required minLength={8} maxLength={72} autoComplete={autoComplete} value={a} onChange={(e) => setA(e.target.value)} aria-describedby="pw-hint" />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Hide passwords" : "Show passwords"} className="absolute right-2 top-1/2 -translate-y-1/2 text-muted"><Icon name={show ? "eye" : "eye"} size={18} /></button></span>
      <span id="pw-hint" className={`mt-1 block text-xs ${a && !ok ? "text-danger" : "text-muted"}`}>At least 8 characters.</span></label>
    <label className="block text-sm">Confirm password<input className="input mt-1" name="confirm" type={show ? "text" : "password"} required minLength={8} maxLength={72} autoComplete={autoComplete} value={b} onChange={(e) => setB(e.target.value)} />
      {b && <span role="status" className={`mt-1 block text-xs ${match ? "text-ok" : "text-danger"}`}>{match ? "Passwords match." : "Passwords do not match yet."}</span>}</label></>);
}
