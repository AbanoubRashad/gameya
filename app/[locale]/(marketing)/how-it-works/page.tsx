import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FeeCalculator } from "@/components/FeeCalculator";
import { formatNumber, type Locale } from "@/lib/format";
import { monthDate } from "@/lib/fees";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const h = await getTranslations({ locale, namespace: "how" });
  return pageMeta(locale, "/how-it-works", t("how"), h("lead"), "/images/og-calendar.jpg");
}

export const revalidate = 3600;

export default async function HowPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("how");
  const start = monthDate(new Date(), 1);
  const steps = [1, 2, 3, 4, 5, 6, 7];

  return (
    <>
      <section className="pt-14 pb-10 text-center flex flex-col items-center gap-[14px]">
        <h1 className="m-0 font-display text-[clamp(46px,9vw,76px)] leading-[1.2]">
          {t("h1a")}
          <br />
          {t("h1b")}
        </h1>
        <p className="m-0 text-lg leading-[1.9] max-w-[640px]">{t("lead")}</p>
      </section>

      <FeeCalculator startISO={start.toISOString()} />

      <section className="pb-[72px] flex flex-col gap-7">
        <h2 className="m-0 font-display text-[clamp(38px,6vw,52px)] border-b-2 border-ink pb-[10px]">{t("stepsH2")}</h2>
        <ol className="grid grid-cols-[repeat(auto-fit,minmax(min(250px,100%),1fr))] gap-5 list-none m-0 p-0">
          {steps.map((i) => (
            <li
              key={i}
              className={`p-[22px] border-2 border-ink flex flex-col gap-2 transition-transform hover:-translate-y-1 hover:shadow-[6px_6px_0_#2A1E17] ${i % 2 === 0 ? "bg-sand" : "bg-paper"}`}
            >
              <span className="font-display text-[44px] leading-none text-terracotta">{formatNumber(i, locale)}</span>
              <h3 className="m-0 text-[19px]">{t(`s${i}t`)}</h3>
              <p className="m-0 text-[15px] leading-[1.8]">{t(`s${i}d`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="p-6 sm:p-10 mb-14 bg-sand border-2 border-ink flex flex-wrap gap-8">
        <div className="flex-[1_1_300px] flex flex-col gap-2">
          <h3 className="m-0 font-display text-[32px]">{t("lateQ")}</h3>
          <p className="m-0 leading-[1.9]">{t("lateA")}</p>
        </div>
        <div className="flex-[1_1_300px] flex flex-col gap-2">
          <h3 className="m-0 font-display text-[32px]">{t("whoQ")}</h3>
          <p className="m-0 leading-[1.9]">{t("whoA")}</p>
        </div>
      </section>
    </>
  );
}
