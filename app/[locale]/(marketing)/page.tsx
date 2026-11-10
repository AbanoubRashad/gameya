import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArchImage } from "@/components/ArchImage";
import { btn } from "@/lib/cx";
import { formatPct, type Locale } from "@/lib/format";
import { FEES } from "@/config/fees";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { ...pageMeta(locale, "/", t("title"), t("description")), title: { absolute: t("title") } };
}

export default async function HomePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("home");
  const p = (x: number) => formatPct(x, locale, false);

  return (
    <>
      <section className="flex flex-wrap items-center gap-12 pt-10 pb-14 md:pt-16 md:pb-20">
        <div className="flex-[1_1_480px] min-w-0 flex flex-col gap-6">
          <span className="self-start px-[14px] py-[6px] border-2 border-ink rounded-full text-[13px] font-bold bg-mustard">{t("badge")}</span>
          <h1 className="m-0 font-display text-[clamp(48px,9vw,84px)] leading-[1.25]">
            {t("h1a")}
            <br />
            {t("h1b")}
            <span className="text-terracotta">{t("h1c")}</span>
          </h1>
          <p className="m-0 text-lg leading-[2] max-w-[520px]">{t("lead")}</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/join" className={btn("terracotta", "lg")}>
              {t("ctaJoin")}
            </Link>
            <Link href="/how-it-works" className={btn("outline", "lg")}>
              {t("ctaCalc")}
            </Link>
          </div>
        </div>

        <div className="flex-[1_1_420px] min-w-0 flex justify-center">
          <div className="relative w-[420px] max-w-full">
            {/* The basket on a rope, lowered from the balcony above. */}
            <div aria-hidden className="absolute -top-12 -end-4 sm:-end-10 z-10 hidden sm:flex flex-col items-center animate-basket">
              <span className="block w-[2px] h-16 bg-ink" />
              <svg width="46" height="34" viewBox="0 0 46 34" className="-mt-[2px]">
                <path d="M4 10 Q23 -4 42 10" fill="none" stroke="#2A1E17" strokeWidth="2.5" />
                <path d="M2 10 h42 l-5 22 h-32 z" fill="#E3A72F" stroke="#2A1E17" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="M9 16 h28 M10 22 h26 M12 28 h22" stroke="#2A1E17" strokeWidth="1.5" />
              </svg>
            </div>
            <ArchImage
              img="balcony"
              alt={t("heroAlt")}
              radius={210}
              priority
              sizes="(max-width: 768px) 92vw, 420px"
              className="h-[clamp(380px,110vw,520px)] md:h-[520px] w-full"
              shadow="12px 12px 0 #1F5B5B"
            />
          </div>
        </div>
      </section>

      <section aria-label={t("whyLabel")} className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] border-2 border-ink mb-[72px]">
        {[
          ["why1t", "why1d", ""],
          ["why2t", "why2d", "bg-sand"],
          ["why3t", "why3d", ""],
        ].map(([h, d, bg], i) => (
          <div key={h} className={`p-7 flex flex-col gap-[10px] ${bg} ${i < 2 ? "border-b-2 md:border-b-0 md:border-e-2 border-ink" : ""}`}>
            <span className="font-display text-[30px] text-terracotta">{t(h)}</span>
            <p className="m-0 leading-[1.9]">{t(d)}</p>
          </div>
        ))}
      </section>

      <section className="pt-14 pb-[72px] border-t-2 border-ink flex flex-wrap gap-10 items-center">
        <div className="flex-[1_1_420px] min-w-0 flex flex-col gap-4">
          <h2 className="m-0 font-display text-[clamp(38px,6vw,52px)] leading-[1.3]">
            {t("slotsH2a")}
            <br />
            {t("slotsH2b")}
          </h2>
          <p className="m-0 text-[17px] leading-[2]">{t("slotsLead")}</p>
          <Link href="/how-it-works" className="font-bold min-h-11 inline-flex items-center self-start">
            {t("tryCalc")}
          </Link>
        </div>
        <div className="flex-[1_1_520px] min-w-0 grid grid-cols-3 border-2 border-ink">
          <div className="px-2 sm:px-[18px] py-6 bg-terracotta text-cream border-e-2 border-ink flex flex-col gap-[6px] text-center">
            <span className="text-sm">{t("early")}</span>
            <span className="font-display text-[clamp(24px,5vw,34px)]">{t("earlyBig")}</span>
            <span className="text-[13px]">{t("earlyRange", { min: p(FEES.earlyMinPct), max: p(FEES.earlyMaxPct) })}</span>
          </div>
          <div className="px-2 sm:px-[18px] py-6 bg-cream border-e-2 border-ink flex flex-col gap-[6px] text-center">
            <span className="text-sm">{t("middle")}</span>
            <span className="font-display text-[clamp(24px,5vw,34px)]">{t("middleBig")}</span>
            <span className="text-[13px]">{t("middleRange")}</span>
          </div>
          <div className="px-2 sm:px-[18px] py-6 bg-teal text-cream flex flex-col gap-[6px] text-center">
            <span className="text-sm">{t("late")}</span>
            <span className="font-display text-[clamp(24px,5vw,34px)]">{t("lateBig")}</span>
            <span className="text-[13px]">{t("lateRange", { min: p(FEES.lateMinPct), max: p(FEES.lateMaxPct) })}</span>
          </div>
        </div>
      </section>

      <section className="on-dark mb-14 px-6 py-10 sm:px-10 sm:py-14 bg-terracotta text-cream border-[3px] border-ink flex flex-wrap items-center justify-between gap-6">
        <h2 className="m-0 font-display text-[clamp(38px,6vw,56px)] leading-[1.3]">
          {t("bandH2a")}
          <br />
          {t("bandH2b")}
        </h2>
        <Link href="/join" className={btn("mustard", "xl")}>
          {t("bandCta")}
        </Link>
      </section>
    </>
  );
}
