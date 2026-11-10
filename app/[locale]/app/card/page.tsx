import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { GameyaCard } from "@/components/GameyaCard";
import { db } from "@/lib/db";
import { dayMonth, formatNumber, money, type Locale } from "@/lib/format";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "cardApp" });
  return { title: t("h1"), robots: { index: false } };
}

export default async function CardAppPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = (await currentUser())!;
  const t = await getTranslations("cardApp");
  const c = await getTranslations("common");
  const [u, txns] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: user.id }, select: { name: true, phone: true } }),
    db.cardTxn.findMany({ where: { userId: user.id }, orderBy: { at: "desc" }, take: 30 }),
  ]);
  const balance = txns.reduce((s, x) => s + x.amount, 0);
  const all = await db.cardTxn.aggregate({ where: { userId: user.id }, _sum: { amount: true } });
  const total = all._sum.amount ?? balance;

  return (
    <>
      <section className="flex flex-wrap gap-10 items-center">
        <div className="flex-[1_1_360px] min-w-0 flex flex-col gap-3">
          <h1 className="m-0 font-display text-[clamp(40px,7vw,60px)] leading-[1.2]">{t("h1")}</h1>
          <span className="text-muted">{t("balance")}</span>
          <span className="font-display text-[clamp(48px,8vw,72px)] leading-none text-terracotta">{money(total, locale)}</span>
          <p className="m-0 text-sm text-muted leading-[1.8] max-w-[420px]">{t("note")}</p>
        </div>
        <div className="flex-[1_1_420px] min-w-0 flex justify-center">
          <GameyaCard holder={u.name} last4={formatNumber(Number(u.phone.slice(-4)), locale).replace(/[٬,]/g, "").padStart(4, locale === "ar" ? "٠" : "0")} brand={c("brand")} />
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="m-0 font-display text-[34px] border-b-2 border-ink pb-2">{t("txH")}</h2>
        {txns.length === 0 ? (
          <p className="text-muted">{t("empty")}</p>
        ) : (
          <ul className="list-none m-0 p-0 bg-paper border-2 border-ink">
            {txns.map((x, i) => (
              <li key={x.id} className={`flex flex-wrap items-center gap-3 px-5 py-3 ${i % 2 ? "bg-sand/40" : ""} ${i < txns.length - 1 ? "border-b border-dashed border-line" : ""}`}>
                <span
                  aria-hidden
                  className={`w-10 h-10 rounded-full flex items-center justify-center font-bold shrink-0 ${x.amount > 0 ? "bg-teal text-cream" : "bg-cream border-2 border-ink"}`}
                >
                  {x.amount > 0 ? "↓" : "↑"}
                </span>
                <span className="flex-1 min-w-[140px] flex flex-col">
                  <strong>{t(`kinds.${x.kind}`)}</strong>
                  <span className="text-sm text-muted">{x.label}</span>
                </span>
                <span className="text-sm text-muted">{dayMonth(x.at, locale)}</span>
                <span className={`font-bold min-w-[110px] text-end ${x.amount > 0 ? "text-teal" : ""}`}>
                  {x.amount > 0 ? "+" : "−"}
                  {money(Math.abs(x.amount), locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
