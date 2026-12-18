export const safeTz = (tz?: string | null) => { try { if (tz) { new Intl.DateTimeFormat("en", { timeZone: tz }); return tz; } } catch { /* invalid */ } return "UTC"; };
export const fmtDate = (d: string | Date | null | undefined, tz?: string | null, o: Intl.DateTimeFormatOptions = { year: "numeric", month: "short", day: "numeric" }) => (d ? new Intl.DateTimeFormat("en-GB", { timeZone: safeTz(tz), ...o }).format(new Date(d)) : "-");
export const fmtDateTime = (d: string | Date | null | undefined, tz?: string | null) => fmtDate(d, tz, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
export const money = (cents: number, cur: string) => `${(cents / 100).toFixed(2)} ${cur}`;
