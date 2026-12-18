# SEO guide (ranking on Google)
Already built in: unique title and description per page, canonical URLs, Open Graph and Twitter cards, a generated share image, `sitemap.xml` (home, lessons list, each lesson overview), `robots.txt` (private pages blocked), JSON-LD structured data (Organization, WebSite, FAQPage, ItemList, Course, BreadcrumbList), a web manifest and favicon, semantic headings, a skip link, fast static public pages, a proper 404 status for missing pages, and `noindex` for "coming soon" lessons and all private pages.
Public pages that can rank: `/`, `/courses`, `/courses/<lesson>`, `/about`. Lesson overview pages show the title, description, counts and grammar titles (never the full textbook content).

Before launch
1. Set `NEXT_PUBLIC_SITE_URL` to your real address (for example `https://www.yourdomain.com`) in Vercel. Canonical links, the sitemap and social cards use it.
2. In Admin > Site settings > SEO, write your own search title (about 60 characters) and description (about 155).
3. Add the site to Google Search Console (search.google.com/search-console), verify the domain, and submit `https://www.yourdomain.com/sitemap.xml`.
4. Fill in each lesson's description in Admin > Lessons > Edit. Unique descriptions help each lesson page rank.
5. Add real written content over time (a short guide for each HSK topic is the strongest way to rank). Only publish textbook content you have the rights to.
6. Check speed with PageSpeed Insights after deploying (aim for LCP under 2.5 s, INP under 200 ms, CLS under 0.1).
Ranking takes weeks and depends on content, links and competition; no setting can guarantee a position.
