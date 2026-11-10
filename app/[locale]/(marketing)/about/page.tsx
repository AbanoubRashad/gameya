import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArchImage } from "@/components/ArchImage";
import { btn } from "@/lib/cx";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const a = await getTranslations({ locale, namespace: "about" });
  return pageMeta(locale, "/about", t("about"), a("lead"), "/images/og-basket.jpg");
}

export default async function AboutPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("about");

  return (
    <>
      <section className="flex flex-wrap gap-12 items-center py-16">
        <div className="flex-[1_1_520px] min-w-0 flex flex-col gap-5">
          <span className="text-[15px] text-muted">{t("eyebrow")}</span>
          <h1 className="m-0 font-display text-[clamp(46px,8.5vw,72px)] leading-[1.25]">
            {t("h1a")}
            <br />
            {t("h1b")}
            <span className="text-terracotta">{t("h1c")}</span>.
          </h1>
          <p className="m-0 text-lg leading-[2]">{t("lead")}</p>
        </div>
        <div className="flex-[1_1_380px] min-w-0 flex justify-center">
          <ArchImage
            img="basket"
            alt={t("heroAlt")}
            radius={190}
            priority
            className="w-[380px] max-w-full h-[460px]"
            shadow="12px 12px 0 #E3A72F"
            sizes="(max-width: 768px) 92vw, 380px"
          />
        </div>
      </section>

      <section aria-label={t("valuesLabel")} className="grid grid-cols-[repeat(auto-fit,minmax(min(260px,100%),1fr))] border-2 border-ink mb-[72px]">
        {(["v1", "v2", "v3"] as const).map((k, i) => (
          <div
            key={k}
            className={`px-7 py-8 flex flex-col gap-[10px] ${i === 1 ? "bg-sand" : ""} ${i < 2 ? "border-b-2 md:border-b-0 md:border-e-2 border-ink" : ""}`}
          >
            <span className="font-display text-[34px] text-terracotta">{t(`${k}t`)}</span>
            <p className="m-0 leading-[1.9]">{t(`${k}d`)}</p>
          </div>
        ))}
      </section>

      <section className="pb-[72px] flex flex-col gap-7">
        <h2 className="m-0 font-display text-[clamp(38px,6vw,52px)] border-b-2 border-ink pb-[10px]">{t("teamH2")}</h2>
        <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(240px,100%),1fr))] gap-6 list-none m-0 p-0">
          <li className="flex flex-col gap-3">
            <div aria-hidden className="h-[220px] border-2 border-ink rounded-t-[120px] bg-mustard flex items-center justify-center font-display text-[72px]">
              {t("founder").charAt(0)}
            </div>
            <strong className="text-lg">{t("founder")}</strong>
            <span className="text-muted">{t("founderRole")}</span>
          </li>
          {[1, 2, 3].map((i) => (
            <li key={i} className="flex flex-col gap-3">
              <div aria-hidden className="h-[220px] border-2 border-dashed border-muted rounded-t-[120px] flex items-center justify-center text-muted">
                {t("photo")}
              </div>
              <strong className="text-lg">{t("memberName")}</strong>
              <span className="text-muted">{t("memberRole")}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className="on-dark mb-14 p-6 sm:p-10 bg-teal text-cream border-2 border-ink flex flex-wrap justify-between items-center gap-5">
        <span className="font-display text-[clamp(30px,5vw,40px)]">{t("jobsQ")}</span>
        <Link href="/careers" className={btn("mustard", "lg", "h-[54px]")}>
          {t("jobsCta")}
        </Link>
      </section>
    </>
  );
}
