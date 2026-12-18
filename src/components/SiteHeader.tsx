import Link from "next/link";
import HeaderAuth from "./HeaderAuth";
import FullscreenButtons from "./FullscreenButtons";
/** Static header (no server work), so every page can be cached and served instantly. */
export default function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/85 backdrop-blur-xl">
      <div className="flex h-12 items-center gap-2 px-3 md:h-14 md:gap-3 md:px-6">
        <Link href="/" className="flex items-center gap-2 font-bold" aria-label="HanziLab home">
          <span className="zh grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-brand to-accent text-base text-white md:h-9 md:w-9 md:text-lg">汉</span><span className="text-base md:text-lg">Hanzi<span className="text-brand">Lab</span></span></Link>
        <FullscreenButtons />
        <div className="mr-auto" />
        <nav className="hidden gap-5 text-sm text-muted md:flex" aria-label="Site"><Link href="/courses" className="hover:text-ink">Lessons</Link><Link href="/about" className="hover:text-ink">About</Link></nav>
        <HeaderAuth />
      </div>
    </header>
  );
}
