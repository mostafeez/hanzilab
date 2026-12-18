import { redirect, notFound } from "next/navigation";
import { isConfigured } from "@/lib/supabase/server";
import { getShell } from "@/lib/auth/guard";
import { getSettings } from "@/lib/settings";
import Sidebar, { type NavItem } from "@/components/Sidebar";
export const metadata = { robots: { index: false } };

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!isConfigured()) notFound();
  const [shell, cfg] = await Promise.all([getShell(), getSettings()]);
  if (!shell) redirect("/login");
  const { profile, unread, staff } = shell;
  const dot = unread > 0;
  const items: NavItem[] = [
    { href: "/student", label: "Dashboard", icon: "grid" }, { href: "/lessons", label: "Lessons", icon: "layers" }, { href: "/student/exams", label: "Mock exams", icon: "timer" },
    { href: "/student/resources", label: "Resources", icon: "file" }, { href: "/student/bookmarks", label: "My words", icon: "bookmark" }, { href: "/student/notes", label: "Notes", icon: "note" },
    { href: "/student/notifications", label: "Notifications", icon: "bell", dot }, { href: "/student/support", label: "Support", icon: "chat" }, ...(cfg.premium_enabled ? [{ href: "/student/upgrade", label: "Premium", icon: "trophy" }] : []),
    { href: "/student/settings", label: "Settings", icon: "sliders" }, ...(staff ? [{ href: "/control-center", label: "Admin panel", icon: "shield" }] : []),
  ];
  const tabs: NavItem[] = [{ href: "/student", label: "Home", icon: "grid" }, { href: "/lessons", label: "Lessons", icon: "layers" }, { href: "/student/exams", label: "Exams", icon: "timer" }, { href: "/student/notifications", label: "Inbox", icon: "bell", dot }, { href: "/student/more", label: "More", icon: "menu" }];
  const code = `HL-${String(profile?.student_no ?? 0).padStart(5, "0")}`;
  return (<div className="flex"><Sidebar userId={shell.user.id} items={items} tabs={tabs} name={profile?.display_name ?? "Student"} code={code} avatar={profile?.avatar_url ?? null} />
    <div className="min-w-0 flex-1 px-3 pb-24 pt-4 md:px-8 md:pb-10 md:pt-6">{children}</div></div>);
}
