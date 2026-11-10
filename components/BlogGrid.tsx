"use client";

import { useState } from "react";
import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { IMAGES, type ImageKey } from "@/components/ArchImage";
import { cx } from "@/lib/cx";
import { formatNumber, type Locale } from "@/lib/format";

export interface PostCard {
  slug: string;
  title: string;
  category: "saving" | "circle" | "home";
  minutes: number;
  image: ImageKey;
  alt: string;
  bg: string;
  featured?: boolean;
}

const CATS = ["all", "saving", "circle", "home"] as const;

export function BlogGrid({ posts, title, lead, children }: { posts: PostCard[]; title: string; lead: string; children?: React.ReactNode }) {
  const t = useTranslations("blog");
  const locale = useLocale() as Locale;
  const [cat, setCat] = useState<(typeof CATS)[number]>("all");
  const shown = cat === "all" ? posts.filter((p) => !p.featured) : posts.filter((p) => p.category === cat);

  return (
    <>
      <section className="pt-14 pb-8 flex flex-wrap justify-between items-end gap-5">
        <div className="flex flex-col gap-[10px]">
          <h1 className="m-0 font-display text-[clamp(46px,9vw,76px)] leading-[1.2]">{title}</h1>
          <p className="m-0 text-[17px]">{lead}</p>
        </div>
        <div role="group" aria-label={t("filterLabel")} className="flex flex-wrap gap-2">
          {CATS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={cat === c}
              onClick={() => setCat(c)}
              className={cx(
                "h-11 px-4 rounded-full border-2 border-ink font-bold transition-colors",
                cat === c ? "bg-ink text-cream" : "bg-transparent text-ink hover:bg-sand",
              )}
            >
              {t(c)}
            </button>
          ))}
        </div>
      </section>
      {cat === "all" && children}
      <ul aria-live="polite" className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-7 pb-[72px] list-none m-0 p-0">
        {shown.map((p) => (
          <li key={p.slug}>
            <Link href={`/blog/${p.slug}`} className="group no-underline text-ink hover:text-ink flex flex-col gap-3">
              <div className="relative h-[220px] border-2 border-ink rounded-t-[120px] overflow-hidden" style={{ background: p.bg }}>
                <Image
                  src={IMAGES[p.image].src}
                  alt={p.alt}
                  fill
                  sizes="(max-width: 768px) 92vw, 380px"
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>
              <span className="text-[13px] font-bold text-terracotta">{t(p.category)}</span>
              <h2 className="m-0 text-xl leading-[1.6] group-hover:underline underline-offset-4">{p.title}</h2>
              <span className="text-[13px] text-muted">{t("minutes", { n: formatNumber(p.minutes, locale) })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
