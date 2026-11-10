import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArchImage } from "@/components/ArchImage";
import { ContactForm } from "@/components/ContactForm";
import { pageMeta } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  const c = await getTranslations({ locale, namespace: "contact" });
  return pageMeta(locale, "/contact", t("contact"), c("lead"), "/images/og-calendar.jpg");
}

export default async function ContactPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ topic?: string; job?: string }>;
}) {
  const { locale } = await params;
  const sp = await searchParams;
  setRequestLocale(locale);
  const t = await getTranslations("contact");
  const rows = [
    ["whatsapp", "whatsappV", ""],
    ["hotline", "hotlineV", "bg-sand"],
    ["email", "emailV", ""],
    ["hours", "hoursV", "bg-sand"],
  ] as const;
  const topic = ["circle", "payment", "card", "other"].includes(sp.topic ?? "") ? sp.topic : "circle";

  return (
    <section className="flex flex-wrap gap-12 pt-16 pb-[72px]">
      <div className="flex-[1_1_420px] min-w-0 flex flex-col gap-[22px]">
        <h1 className="m-0 font-display text-[clamp(46px,9vw,76px)] leading-[1.2]">
          {t("h1a")}
          <br />
          <span className="text-terracotta">{t("h1b")}</span>
        </h1>
        <p className="m-0 text-lg leading-[2]">{t("lead")}</p>
        <ArchImage
          img="calendar"
          alt={t("imgAlt")}
          radius={130}
          borderWidth={2}
          className="h-[260px]"
          objectPosition="30% 50%"
          sizes="(max-width: 768px) 92vw, 560px"
        />
        <dl className="flex flex-col border-2 border-ink m-0">
          {rows.map(([k, v, bg], i) => (
            <div key={k} className={`flex flex-wrap justify-between gap-2 px-5 py-4 ${bg} ${i < 3 ? "border-b-2 border-ink" : ""}`}>
              <dt>{t(k)}</dt>
              <dd className="m-0 font-bold" dir={k === "hours" ? undefined : "ltr"}>
                {t(v)}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <ContactForm key={`${topic}-${sp.job ?? ""}`} defaultTopic={topic} job={sp.job?.slice(0, 80)} />
    </section>
  );
}
