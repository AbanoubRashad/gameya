import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import type { ImageKey } from "@/components/ArchImage";

export type BlogCategory = "saving" | "circle" | "home";

export interface PostMeta {
  slug: string;
  title: string;
  title_en: string;
  excerpt: string;
  excerpt_en: string;
  category: BlogCategory;
  minutes: number;
  image: ImageKey;
  alt: string;
  date: string;
  featured?: boolean;
}

const DIR = path.join(process.cwd(), "content", "blog");

export async function getPosts(): Promise<PostMeta[]> {
  const files = (await fs.readdir(DIR)).filter((f) => f.endsWith(".mdx"));
  const posts = await Promise.all(
    files.map(async (f) => {
      const { data } = matter(await fs.readFile(path.join(DIR, f), "utf8"));
      return { ...(data as Omit<PostMeta, "slug">), slug: f.replace(/\.mdx$/, "") };
    }),
  );
  return posts.sort((a, b) => b.date.localeCompare(a.date));
}

export async function getPost(slug: string): Promise<{ meta: PostMeta; body: string } | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  try {
    const raw = await fs.readFile(path.join(DIR, `${slug}.mdx`), "utf8");
    const { data, content } = matter(raw);
    return { meta: { ...(data as Omit<PostMeta, "slug">), slug }, body: content };
  } catch {
    return null;
  }
}

/** Arch background colours from the design, by image. */
export const POST_BG: Record<string, string> = {
  envelopes: "#C4532F",
  basket: "#E3A72F",
  school: "#1F5B5B",
  stairs: "#EBD9B8",
  jar: "#A63F1F",
  balcony: "#1F5B5B",
  calendar: "#1F5B5B",
};
