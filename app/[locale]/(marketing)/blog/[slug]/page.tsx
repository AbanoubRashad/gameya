import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import remarkGfm from "remark-gfm";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArchImage } from "@/components/ArchImage";
import { getPost, getPosts } from "@/lib/blog";
import { btn } from "@/lib/cx";
import { formatNumber, type Locale } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }): Promise<Metadata> {
  const { locale, slug } = await params;
  const post = await getPost(slug);
  if (!post) return {};
  const m = post.meta;
  return pageMeta(locale, `/blog/${slug}`, locale === "en" ? m.title_en : m.title, locale === "en" ? m.excerpt_en : m.excerpt, `/images/og-${m.image}.jpg`);
}

export default async function PostPage({ params }: { params: Promise<{ locale: Locale; slug: string }> }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const post = await getPost(slug);
  if (!post) notFound();
  const t = await getTranslations("blog");
  const m = post.meta;
  const others = (await getPosts()).filter((p) => p.slug !== slug).slice(0, 3);

  return (
    <article className="pt-10 pb-[72px]">
      <Link href="/blog" className="font-bold text-sm min-h-11 inline-flex items-center">
        {t("back")}
      </Link>
      <header className="flex flex-wrap gap-10 items-end mt-4 mb-10">
        <div className="flex-[1_1_480px] min-w-0 flex flex-col gap-4">
          <span className="text-[13px] font-bold text-terracotta">
            {t(m.category)} · {t("minutes", { n: formatNumber(m.minutes, locale) })}
          </span>
          <h1 className="m-0 font-display text-[clamp(38px,6.5vw,60px)] leading-[1.3]">{locale === "en" ? m.title_en : m.title}</h1>
          <p className="m-0 text-lg leading-[1.9] text-muted">{locale === "en" ? m.excerpt_en : m.excerpt}</p>
        </div>
        <ArchImage img={m.image} alt={m.alt} radius={150} priority className="flex-[1_1_320px] min-w-0 h-[300px]" shadow="10px 10px 0 #1F5B5B" />
      </header>
      <div lang="ar" dir="rtl" className="prose-gameya max-w-[720px] mx-auto bg-paper border-2 border-ink px-5 py-7 sm:px-10 sm:py-10">
        <MDXRemote source={post.body} options={{ mdxOptions: { remarkPlugins: [remarkGfm] } }} />
      </div>

      <section className="on-dark max-w-[720px] mx-auto mt-10 p-6 bg-teal text-cream border-2 border-ink flex flex-wrap justify-between items-center gap-4">
        <span className="font-display text-3xl">{t("ctaQ")}</span>
        <Link href="/how-it-works" className={btn("mustard", "md")}>
          {t("ctaA")}
        </Link>
      </section>

      <section className="mt-14">
        <h2 className="font-display text-4xl border-b-2 border-ink pb-2 mb-6">{t("more")}</h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] gap-6 list-none m-0 p-0">
          {others.map((p) => (
            <li key={p.slug}>
              <Link href={`/blog/${p.slug}`} className="block p-5 border-2 border-ink bg-paper no-underline text-ink hover:text-ink hover:shadow-[6px_6px_0_#A63F1F] transition-shadow h-full">
                <span className="text-[13px] font-bold text-terracotta">{t(p.category)}</span>
                <h3 className="mt-2 mb-0 text-lg leading-[1.6]">{locale === "en" ? p.title_en : p.title}</h3>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
