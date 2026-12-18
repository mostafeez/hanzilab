import Link from "next/link";
import Icon from "@/components/Icon";
export const metadata = { title: "More" };
const items = [["/student/bookmarks", "My words", "bookmark"], ["/student/notes", "Notes", "note"], ["/student/resources", "Resources", "file"], ["/student/support", "Support", "chat"], ["/student/upgrade", "Premium", "trophy"], ["/student/settings", "Settings", "sliders"]];
export default function Page() { return (<div className="mx-auto max-w-lg"><h1 className="mb-4 text-2xl font-bold">More</h1><div className="grid grid-cols-2 gap-3">{items.map(([h, l, i]) => <Link key={h} href={h} className="card flex items-center gap-3 active:scale-95"><Icon name={i} size={22} className="text-brand" />{l}</Link>)}</div></div>); }
