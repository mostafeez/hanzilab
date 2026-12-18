import { PDFDocument } from "pdf-lib";
import { writeFileSync } from "node:fs";
import { buildInvoicePdf } from "../src/lib/invoice-pdf";
const base = { site_name: "HanziLab", invoice_no: "INV-2026-000012", created_at: "2026-11-18T09:30:00Z", status: "pending", reference: "TRX9A8B7C", method: "bKash", details: { sender: "01700000000" }, method_fields: [{ key: "sender", label: "Your bKash number" }], note: null, promo_code: "SAVE20", currency: "USD", original_cents: 2499, discount_cents: 500, amount_cents: 1999, plan: { name: "Quarterly", duration_days: 90 }, student: { name: "Md Mostafejur", email: "student@example.com", student_no: 301, country: "Bangladesh" } };
(async () => {
  let bad = 0; const ok = (n: string, c: boolean) => { console.log((c ? "PASS " : "FAIL ") + n); if (!c) bad++; };
  const pdf = await buildInvoicePdf(base, "Asia/Shanghai"); const doc = await PDFDocument.load(pdf);
  ok("a valid one-page PDF is produced", doc.getPageCount() === 1 && Buffer.from(pdf.slice(0, 5)).toString() === "%PDF-"); writeFileSync("/tmp/invoice-sample.pdf", pdf);
  ok("PDF title carries the invoice number", doc.getTitle() === "Invoice INV-2026-000012");
  const noPromo = await buildInvoicePdf({ ...base, promo_code: null, discount_cents: 0, amount_cents: 2499, status: "approved" }, "UTC"); ok("invoice without a promo builds", (await PDFDocument.load(noPromo)).getPageCount() === 1);
  const weird = await buildInvoicePdf({ ...base, student: { ...base.student, name: "李 明 🙂" }, details: { sender: "a".repeat(300) } }, "UTC"); ok("non-Latin names do not crash the PDF", (await PDFDocument.load(weird)).getPageCount() === 1);
  process.exit(bad ? 1 : 0);
})();
