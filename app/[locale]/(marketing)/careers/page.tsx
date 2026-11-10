import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { ArchImage } from "@/components/ArchImage";
import { db } from "@/lib/db";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const c = await getTranslations({ locale, namespace: "careers" });
  return pageMeta(locale, "/careers", t("careers"), c("lead"), "/images/og-stairs.jpg");
}

export const revalidate = 600;

async function loadJobs() {
  try {
    return await db.job.findMany({ orderBy: { order: "asc" } });
  } catch {
    return [];
  }
}

export default async function CareersPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("careers");
  const jobs = await loadJobs();

  return (
    <>
      <section className="pt-16 pb-12 flex flex-wrap gap-12 items-center">
        <div className="flex-[1_1_460px] min-w-0 flex flex-col gap-4">
          <h1 className="m-0 font-display text-[clamp(44px,8.5vw,76px)] leading-[1.2]">
            {t("h1a")}
            <br />
            <span className="text-terracotta">{t("h1b")}</span>
          </h1>
          <p className="m-0 text-lg leading-[2]">{t("lead")}</p>
        </div>
        <ArchImage
          img="stairs"
          alt={t("heroAlt")}
          radius={190}
          priority
          className="flex-[1_1_420px] min-w-0 h-[380px]"
          shadow="12px 12px 0 #A63F1F"
          sizes="(max-width: 768px) 92vw, 520px"
        />
      </section>

      <section aria-label={t("perksLabel")} className="grid grid-cols-[repeat(auto-fit,minmax(min(220px,100%),1fr))] border-2 border-ink mb-14">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className={`p-6 ${i % 2 === 0 ? "bg-sand" : ""} ${i < 4 ? "border-b-2 lg:border-b-0 lg:border-e-2 border-ink" : ""}`}>
            <strong className="text-[17px]">{t(`p${i}t`)}</strong>
            <p className="mt-2 mb-0 text-sm leading-[1.8]">{t(`p${i}d`)}</p>
          </div>
        ))}
      </section>

      <section className="pb-[72px] flex flex-col">
        <h2 className="mt-0 mb-4 font-display text-[clamp(36px,5.5vw,48px)]">{t("jobsH2")}</h2>
        {jobs.length === 0 ? (
          <p className="py-6 border-y-2 border-ink m-0">{t("empty")}</p>
        ) : (
          <ul className="list-none m-0 p-0 border-b-2 border-ink">
            {jobs.map((j, i) => (
              <li key={j.id}>
                <Link
                  href={{ pathname: "/contact", query: { topic: "other", job: j.title } }}
                  className={`group flex flex-wrap items-center gap-4 py-[22px] no-underline text-ink hover:text-ink hover:bg-paper transition-colors ${i === 0 ? "border-t-2 border-ink" : "border-t border-dashed border-line"}`}
                >
                  <span className="flex-[1_1_300px] font-bold text-xl" dir="auto">
                    {j.title}
                  </span>
                  <span className="px-3 py-1 border-2 border-ink rounded-full text-[13px]">{j.team}</span>
                  <span className="text-sm text-muted">{j.location}</span>
                  <span className="font-bold text-terracotta transition-transform group-hover:-translate-x-1 rtl:group-hover:translate-x-[-4px] ltr:group-hover:translate-x-1">
                    {t("apply")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
