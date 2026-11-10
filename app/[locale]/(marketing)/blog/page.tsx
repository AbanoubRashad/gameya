import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { BlogGrid } from "@/components/BlogGrid";
import { IMAGES } from "@/components/ArchImage";
import { getPosts, POST_BG } from "@/lib/blog";
import { formatNumber, type Locale } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const b = await getTranslations({ locale, namespace: "blog" });
  return pageMeta(locale, "/blog", t("blog"), b("lead"), "/images/og-envelopes.jpg");
}

export default async function BlogPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("blog");
  const posts = await getPosts();
  const featured = posts.find((p) => p.featured) ?? posts[0];
  const title = (p: (typeof posts)[number]) => (locale === "en" ? p.title_en : p.title);

  const cards = posts.map((p) => ({
    slug: p.slug,
    title: title(p),
    category: p.category,
    minutes: p.minutes,
    image: p.image,
    alt: p.alt,
    bg: POST_BG[p.image] ?? "#EBD9B8",
    featured: p.slug === featured.slug,
  }));

  return (
    <BlogGrid posts={cards} title={t("h1")} lead={t("lead")}>
      <Link
        href={`/blog/${featured.slug}`}
        className="group flex flex-wrap border-2 border-ink mb-10 no-underline text-ink hover:text-ink bg-paper hover:shadow-[8px_8px_0_#1F5B5B] transition-shadow"
      >
        <div className="relative flex-[1_1_420px] min-h-[260px] md:min-h-[320px] border-b-2 md:border-b-0 md:border-e-2 border-ink overflow-hidden">
          <Image
            src={IMAGES[featured.image].src}
            alt={featured.alt}
            fill
            priority
            sizes="(max-width: 768px) 100vw, 600px"
            className="object-cover transition-transform duration-700 group-hover:scale-105"
          />
        </div>
        <div className="flex-[1_1_420px] min-w-0 p-6 sm:p-9 flex flex-col gap-[14px] justify-center">
          <span className="text-[13px] font-bold text-terracotta">
            {t(featured.category)} · {t("minutes", { n: formatNumber(featured.minutes, locale) })}
          </span>
          <h2 className="m-0 font-display text-[clamp(30px,4.5vw,44px)] leading-[1.3]">{title(featured)}</h2>
          <p className="m-0 leading-[1.9]">{locale === "en" ? featured.excerpt_en : featured.excerpt}</p>
          <span className="font-bold text-terracotta">{t("read")}</span>
        </div>
      </Link>
    </BlogGrid>
  );
}
