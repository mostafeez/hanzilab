import type { Metadata, Viewport } from "next";
import "./globals.css";
import SiteHeader from "@/components/SiteHeader";
import Analytics from "@/components/Analytics";
import PageViews from "@/components/PageViews";
import JsonLd from "@/components/JsonLd";
import { getSettings } from "@/lib/settings";

const SITE = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
export async function generateMetadata(): Promise<Metadata> {
  const cfg = await getSettings();
  return {
    metadataBase: new URL(SITE), title: { default: cfg.seo_title, template: `%s | ${cfg.site_name}` }, description: cfg.seo_description, applicationName: cfg.site_name,
    keywords: ["learn Chinese", "HSK 3.0", "HSK 4", "Chinese vocabulary", "Chinese dialogues", "pinyin", "Chinese grammar", "HSK mock exam", "Mandarin lessons online"],
    alternates: { canonical: "/" }, robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: { type: "website", siteName: cfg.site_name, title: cfg.seo_title, description: cfg.seo_description, url: "/", locale: "en_US" },
    twitter: { card: "summary_large_image", title: cfg.seo_title, description: cfg.seo_description },
  };
}
export const viewport: Viewport = { themeColor: "#438FE8", width: "device-width", initialScale: 1 };
const themeScript = `try{var d=document.documentElement,m=document.cookie.match(/hl-theme=(light|cream|dark)/);d.dataset.theme=m?m[1]:"light";if(localStorage.getItem("hl-sb")==="1")d.dataset.sb="1"}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="light" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded focus:bg-surface focus:p-2">Skip to content</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <Analytics /><PageViews />
        <JsonLd data={{ "@context": "https://schema.org", "@graph": [
          { "@type": "Organization", "@id": `${SITE}/#org`, name: "HanziLab", alternateName: "汉字实验室", url: SITE, logo: `${SITE}/icon.svg` },
          { "@type": "WebSite", "@id": `${SITE}/#site`, url: SITE, name: "HanziLab", inLanguage: "en", publisher: { "@id": `${SITE}/#org` } }] }} />
        <footer className="border-t border-line bg-surface px-5 py-8 text-center text-sm text-muted"><div className="zh text-2xl text-brand">汉字实验室</div><p className="mt-1">HanziLab · Make Chinese learning interactive, accessible and structured.</p>
          <nav className="mt-3 flex flex-wrap justify-center gap-4" aria-label="Footer"><a href="/courses">Lessons</a><a href="/about">About</a><a href="/#faq">FAQ</a><a href="/login">Log in</a></nav></footer>
      </body>
    </html>
  );
}
