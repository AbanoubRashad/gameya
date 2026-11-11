import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/app", "/en/app", "/admin", "/en/admin", "/login", "/en/login", "/api/"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
