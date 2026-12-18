import { requirePermission, hasPerm } from "@/lib/auth/guard";
import AdminSidebar, { type AdminGroup } from "@/components/AdminSidebar";
export const metadata = { title: "Admin panel", robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { sb } = await requirePermission("content.read"); // database-backed check; non-staff get a 404
  const [pay, sup, canPay, canSupport] = await Promise.all([sb.from("payments").select("id", { count: "exact", head: true }).eq("status", "pending").eq("admin_seen", false), sb.from("support_conversations").select("id", { count: "exact", head: true }).neq("status", "resolved"), hasPerm("payments.read"), hasPerm("support.write")]);
  const groups: AdminGroup[] = [
    { title: "Overview", items: [{ href: "/control-center", label: "Master dashboard", icon: "grid" }] },
    { title: "Learning", items: [{ href: "/control-center/chapters", label: "Lessons", icon: "layers" }, { href: "/control-center/import", label: "Import lesson", icon: "upload" }, { href: "/control-center/exams", label: "Mock exams", icon: "timer" }, { href: "/control-center/resources", label: "Resources", icon: "file" }] },
    { title: "People", items: [{ href: "/control-center/users", label: "Users", icon: "users" }, { href: "/control-center/support", label: "Support inbox", icon: "chat", badge: canSupport ? sup.count ?? 0 : 0 }] },
    { title: "Subscriptions", items: [{ href: "/control-center/payments", label: "Payments", icon: "card", badge: canPay ? pay.count ?? 0 : 0 }, { href: "/control-center/subscriptions", label: "Subscriptions", icon: "trophy" }, { href: "/control-center/plans", label: "Plans and offers", icon: "star" }, { href: "/control-center/payment-methods", label: "Payment methods", icon: "qr" }, { href: "/control-center/promo-codes", label: "Promo codes", icon: "tag" }] },
    { title: "Communication", items: [{ href: "/control-center/announcements", label: "Announcements", icon: "news" }, { href: "/control-center/notifications", label: "Send notification", icon: "bell" }] },
    { title: "System", items: [{ href: "/control-center/settings", label: "Site settings", icon: "sliders" }, { href: "/control-center/audit", label: "Audit log", icon: "shield" }] },
  ];
  return (<div className="md:flex"><AdminSidebar groups={groups} /><div className="min-w-0 flex-1 px-3 py-4 md:px-8 md:py-6">{children}</div></div>);
}
