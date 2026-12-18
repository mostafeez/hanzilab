"use client";
import { useEffect, useState } from "react";
export default function Clock({ tz }: { tz?: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  if (!now) return <div className="h-16 w-40" />;
  return (<div className="text-right"><div className="font-mono text-3xl font-semibold tabular-nums" aria-label="Current time">{now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: tz })}</div>
    <div className="text-sm text-muted">{tz ? `${tz.replace("_", " ")} · ` : ""}{now.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: tz })}</div></div>);
}
