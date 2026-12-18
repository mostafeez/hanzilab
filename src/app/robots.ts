import type { MetadataRoute } from "next";
export default function robots(): MetadataRoute.Robots {
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return { rules: [{ userAgent: "*", allow: ["/", "/courses", "/about"], disallow: ["/control-center", "/student", "/lesson", "/lessons", "/api", "/auth", "/login", "/signup", "/forgot-password", "/reset-password", "/maintenance"] }], sitemap: `${site}/sitemap.xml`, host: site };
}
