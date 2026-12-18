import { requirePermission } from "@/lib/auth/guard";
import ImportForm from "@/components/ImportForm";
export default async function ImportPage() {
  await requirePermission("content.write");
  return (<><h1 className="mb-4 text-2xl font-semibold">Import lesson</h1><ImportForm /></>);
}
