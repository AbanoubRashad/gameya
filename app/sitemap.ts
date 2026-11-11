import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/blog";
import { SITE_URL, localePath } from "@/lib/seo";

const PAGES = ["/", "/how-it-works", "/about", "/card", "/careers", "/contact", "/blog", "/legal/privacy", "/legal/terms", "/join"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await getPosts();
  const paths = [...PAGES, ...posts.map((p) => `/blog/${p.slug}`)];
  return paths.map((p) => ({
    url: SITE_URL + localePath("ar", p),
    lastModified: new Date(),
    changeFrequency: p.startsWith("/blog/") ? "monthly" : "weekly",
    priority: p === "/" ? 1 : p === "/how-it-works" ? 0.9 : 0.6,
    alternates: { languages: { ar: SITE_URL + localePath("ar", p), en: SITE_URL + localePath("en", p) } },
  }));
}
