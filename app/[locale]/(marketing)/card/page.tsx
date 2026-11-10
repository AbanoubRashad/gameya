import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArchImage } from "@/components/ArchImage";
import { GameyaCard } from "@/components/GameyaCard";
import { btn } from "@/lib/cx";
import { formatNumber, type Locale } from "@/lib/format";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const c = await getTranslations({ locale, namespace: "card" });
  return pageMeta(locale, "/card", t("card"), c("lead"), "/images/og-jar.jpg");
}

export default async function CardPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("card");
  const c = await getTranslations("common");

  return (
    <>
      <section className="flex flex-wrap gap-14 items-center py-12 md:py-[72px]">
        <div className="flex-[1_1_460px] min-w-0 flex flex-col gap-5">
          <h1 className="m-0 font-display text-[clamp(46px,9vw,76px)] leading-[1.2]">
            {t("h1a")}
            <br />
            <span className="text-terracotta">{t("h1b")}</span>
          </h1>
          <p className="m-0 text-lg leading-[2]">{t("lead")}</p>
          <Link href="/join?pay=CARD" className={btn("terracotta", "lg", "self-start")}>
            {t("cta")}
          </Link>
        </div>
        <div className="flex-[1_1_440px] min-w-0 flex justify-center">
          <GameyaCard holder={t("holder")} last4={formatNumber(2026, locale).replace(/[٬,]/g, "")} brand={c("brand")} />
        </div>
      </section>

      <section className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-5 mb-[72px]">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className={`p-[26px] border-2 border-ink flex flex-col gap-[10px] transition-transform hover:-translate-y-1 hover:shadow-[6px_6px_0_#A63F1F] ${i % 2 ? "bg-paper" : "bg-sand"}`}
          >
            <span className="font-display text-[30px] text-terracotta">{t(`f${i}t`)}</span>
            <p className="m-0 leading-[1.9]">{t(`f${i}d`)}</p>
          </div>
        ))}
      </section>

      <section className="pb-[72px] flex flex-wrap gap-10 items-start">
        <div className="flex-[1_1_520px] min-w-0 flex flex-col gap-4">
          <h2 className="m-0 font-display text-[clamp(36px,5.5vw,48px)] border-b-2 border-ink pb-[10px]">{t("faqH2")}</h2>
          {[1, 2, 3].map((i) => (
            <details key={i} className={`group py-[14px] ${i < 3 ? "border-b border-dashed border-line" : ""}`}>
              <summary className="font-bold text-[17px] min-h-11 flex items-center justify-between gap-3 list-none">
                {t(`q${i}`)}
                <span aria-hidden className="font-display text-2xl text-terracotta transition-transform group-open:rotate-45">+</span>
              </summary>
              <p className="mt-[10px] mb-0 leading-[1.9]">{t(`a${i}`)}</p>
            </details>
          ))}
        </div>
        <ArchImage img="jar" alt={t("jarAlt")} radius={180} className="flex-[1_1_360px] min-w-0 h-[420px]" sizes="(max-width: 768px) 92vw, 460px" />
      </section>
    </>
  );
}
