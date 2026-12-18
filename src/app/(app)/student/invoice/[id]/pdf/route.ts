import { requireUser, getShell } from "@/lib/auth/guard";
import { safeTz } from "@/lib/format";
import { buildInvoicePdf } from "@/lib/invoice-pdf";
export const dynamic = "force-dynamic";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const { sb } = await requireUser(); const { data: inv } = await sb.rpc("payment_invoice", { p_id: params.id });
  if (!inv) return new Response("Not found", { status: 404 });
  const bytes = await buildInvoicePdf(inv, safeTz((await getShell())?.profile?.timezone));
  return new Response(bytes as unknown as BodyInit, { headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${inv.invoice_no}.pdf"`, "Cache-Control": "private, no-store" } });
}
