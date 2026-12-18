/** Optional email through Resend (resend.com). Does nothing unless RESEND_API_KEY and MAIL_FROM are set, and never blocks or breaks a page. */
export async function sendEmail(to: string | undefined, subject: string, html: string): Promise<boolean> {
  const key = process.env.RESEND_API_KEY, from = process.env.MAIL_FROM; if (!key || !from || !to) return false;
  try { const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, body: JSON.stringify({ from, to, subject, html }), signal: AbortSignal.timeout(5000) }); return r.ok; } catch { return false; }
}
const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));
export const mailHtml = (title: string, body: string) => `<div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;padding:24px;border:1px solid #dce8f6;border-radius:12px"><div style="font-size:20px;font-weight:700;color:#438FE8">HanziLab</div><h2 style="color:#172B45">${esc(title)}</h2><p style="color:#4a6178;line-height:1.5">${esc(body)}</p></div>`;
