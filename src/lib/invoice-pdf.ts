import { PDFDocument, StandardFonts, rgb } from "pdf-lib";

const clean = (t: unknown) => String(t ?? "").replace(/[^\x20-\x7E]/g, "?");   // the standard PDF fonts only draw Latin letters
const STATUS: Record<string, string> = { pending: "PENDING APPROVAL", approved: "APPROVED", rejected: "REJECTED", refunded: "REFUNDED" };
const NOTE: Record<string, string> = { pending: "Your payment is pending approval. Please wait: the authority will check your proof and approve your plan. You will get a notification as soon as it is done.", approved: "Approved. Your premium access is active. Thank you!", rejected: "This payment was not approved. You can submit a new payment from the Premium page.", refunded: "This payment was refunded." };

/** Draws the invoice as a one-page A4 PDF. Pure function: easy to test. */
export async function buildInvoicePdf(inv: any, tz: string): Promise<Uint8Array> {
  const cur = inv.currency as string, m = (c: number) => `${(c / 100).toFixed(2)} ${cur}`;
  const when = new Intl.DateTimeFormat("en-GB", { timeZone: tz, dateStyle: "medium", timeStyle: "short" }).format(new Date(inv.created_at)) + ` (${tz})`;
  const pdf = await PDFDocument.create(); pdf.setTitle(`Invoice ${inv.invoice_no}`); const page = pdf.addPage([595.28, 841.89]); const H = 841.89, W = 595.28;
  const font = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.17, 0.27), muted = rgb(0.44, 0.5, 0.59), line = rgb(0.86, 0.91, 0.96), blue = rgb(0.26, 0.56, 0.91), green = rgb(0.09, 0.55, 0.38);
  const text = (t: string, x: number, y: number, o: { size?: number; bold?: boolean; color?: ReturnType<typeof rgb>; right?: boolean } = {}) => { const f = o.bold ? bold : font, size = o.size ?? 10, s = clean(t); page.drawText(s, { x: o.right ? x - f.widthOfTextAtSize(s, size) : x, y: H - y, size, font: f, color: o.color ?? ink }); };
  const wrap = (t: string, width: number, size = 10) => { const out: string[] = []; let cur2 = ""; for (const w of clean(t).split(" ")) { const next = cur2 ? `${cur2} ${w}` : w; if (font.widthOfTextAtSize(next, size) > width && cur2) { out.push(cur2); cur2 = w; } else cur2 = next; } if (cur2) out.push(cur2); return out; };
  const hr = (y: number) => page.drawLine({ start: { x: 40, y: H - y }, end: { x: W - 40, y: H - y }, thickness: 0.7, color: line });
  // header with logo
  page.drawRectangle({ x: 0, y: H - 110, width: W, height: 110, color: rgb(0.93, 0.96, 1) });
  page.drawRectangle({ x: 40, y: H - 86, width: 44, height: 44, color: blue }); text("H", 55, 72, { size: 26, bold: true, color: rgb(1, 1, 1) });
  text("HanziLab", 94, 62, { size: 20, bold: true }); text(inv.site_name, 94, 78, { size: 9, color: muted });
  text("INVOICE", W - 40, 62, { size: 22, bold: true, right: true }); text(inv.invoice_no, W - 40, 80, { size: 10, right: true, color: muted });
  const stat = STATUS[inv.status] ?? String(inv.status).toUpperCase(), sw = bold.widthOfTextAtSize(stat, 9) + 16;
  page.drawRectangle({ x: W - 40 - sw, y: H - 108 + 2, width: sw, height: 16, color: inv.status === "approved" ? rgb(0.82, 0.95, 0.88) : rgb(1, 0.94, 0.78) }); text(stat, W - 40 - sw + 8, 104, { size: 9, bold: true, color: inv.status === "approved" ? green : rgb(0.6, 0.38, 0.02) });
  // billed to / date
  text("BILLED TO", 40, 150, { size: 8, bold: true, color: muted }); text(inv.student.name ?? "Student", 40, 166, { size: 12, bold: true }); text(inv.student.email ?? "", 40, 181, { color: muted });
  text(`HL-${String(inv.student.student_no).padStart(5, "0")}`, 40, 195, { size: 9, color: muted });
  text("DATE AND TIME", W - 40, 150, { size: 8, bold: true, color: muted, right: true }); text(when, W - 40, 166, { right: true });
  // items table
  page.drawRectangle({ x: 40, y: H - 258, width: W - 80, height: 24, color: rgb(0.96, 0.98, 1) });
  text("DESCRIPTION", 50, 250, { size: 8, bold: true, color: muted }); text("DURATION", 330, 250, { size: 8, bold: true, color: muted }); text("AMOUNT", W - 50, 250, { size: 8, bold: true, color: muted, right: true });
  let y = 280; text(`${inv.plan.name} plan`, 50, y, { bold: true, size: 11 }); text(inv.plan.duration_days ? `${inv.plan.duration_days} days` : "No expiry", 330, y, { color: muted }); text(m(inv.original_cents), W - 50, y, { right: true }); y += 12; hr(y); y += 20;
  if (inv.discount_cents > 0) { text(`Promo code ${inv.promo_code}`, 50, y, { color: green }); text(`-${m(inv.discount_cents)}`, W - 50, y, { right: true, color: green }); y += 12; hr(y); y += 20; }
  text("Total", 50, y, { bold: true, size: 13 }); text(m(inv.amount_cents), W - 50, y, { bold: true, size: 15, right: true, color: blue }); y += 40;
  // payment details
  text("PAYMENT", 40, y, { size: 8, bold: true, color: muted }); y += 18;
  const labels = new Map(((inv.method_fields ?? []) as { key: string; label: string }[]).map((f) => [f.key, f.label]));
  const rows: [string, string][] = [["Method", inv.method], ["Reference", inv.reference], ...Object.entries((inv.details ?? {}) as Record<string, string>).map(([k, v]) => [labels.get(k) ?? k, v] as [string, string])];
  if (inv.promo_code) rows.push(["Promo code", inv.promo_code]);
  for (const [k, v] of rows) { text(k, 40, y, { color: muted }); text(v, 150, y); y += 16; }
  y += 14;
  // wait-for-approval note
  const note = wrap(NOTE[inv.status] ?? "", W - 110, 10), hbox = 34 + note.length * 14;
  page.drawRectangle({ x: 40, y: H - y - hbox, width: W - 80, height: hbox, color: inv.status === "pending" ? rgb(1, 0.97, 0.88) : rgb(0.95, 0.97, 0.99) });
  text(inv.status === "pending" ? "Wait for approval" : "Status", 54, y + 20, { bold: true, size: 11 }); note.forEach((l, i) => text(l, 54, y + 38 + i * 14, { size: 10 }));
  // footer
  hr(H - 70); text(`Thank you for choosing ${inv.site_name}. Keep this invoice for your records.`, W / 2 - font.widthOfTextAtSize(clean(`Thank you for choosing ${inv.site_name}. Keep this invoice for your records.`), 9) / 2, H - 52, { size: 9, color: muted });
  return await pdf.save();
}
