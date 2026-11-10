import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { ProfileForm } from "@/components/ProfileForm";
import { FEES } from "@/config/fees";
import { db } from "@/lib/db";
import { btn } from "@/lib/cx";
import { formatNumber, formatPct, money, type Locale } from "@/lib/format";
import { logoutAction } from "@/lib/auth-actions";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "profile" });
  return { title: t("h1"), robots: { index: false } };
}

export default async function ProfilePage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = (await currentUser())!;
  const t = await getTranslations("profile");
  const a = await getTranslations("app");
  const c = await getTranslations("common");
  const u = await db.user.findUniqueOrThrow({ where: { id: session.id }, include: { address: true, kyc: true, credit: true } });
  const credit = u.credit ?? { score: 70, onTimeCount: 0, lateCount: 0, earlySlotsUnlocked: false, maxPayout: 5_000_000 };
  const flags = [
    ["front", u.kyc?.frontUploaded],
    ["back", u.kyc?.backUploaded],
    ["extra", u.kyc?.extraDocUploaded],
  ] as const;

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4">
        <h1 className="m-0 font-display text-[clamp(40px,7vw,60px)]">{t("h1")}</h1>
        <form action={logoutAction}>
          <button type="submit" className={btn("outline", "md")}>
            {c("logout")}
          </button>
        </form>
      </div>
      <div className="flex flex-wrap gap-8 items-start">
        <div className="flex-[1_1_480px] min-w-0">
          <ProfileForm name={u.name} phone={u.phone} address={{ governorate: u.address?.governorate ?? "", area: u.address?.area ?? "", line: u.address?.line ?? "" }} />
        </div>
        <div className="flex-[1_1_320px] min-w-0 flex flex-col gap-6">
          <section className="on-dark p-6 bg-teal text-cream border-2 border-ink flex flex-col gap-2">
            <h2 className="m-0 text-sm font-normal">{t("scoreH")}</h2>
            <span className="font-display text-[72px] leading-none text-mustard">{formatPct(credit.score, locale, false)}</span>
            <div className="h-3 bg-teal-line border border-cream/40" aria-hidden>
              <div className="h-full bg-mustard" style={{ width: `${credit.score}%` }} />
            </div>
            <span className="text-sm leading-[1.8]">{a("scoreText", { onTime: formatNumber(credit.onTimeCount, locale), late: credit.lateCount, d: formatNumber(credit.lateCount, locale) })}</span>
            <span className="text-sm font-bold">{credit.earlySlotsUnlocked ? t("earlyUnlocked") : t("earlyLocked", { min: formatNumber(FEES.earlyUnlockScore, locale) })}</span>
            <span className="text-sm text-teal-text">{t("maxPayout", { amount: money(credit.maxPayout, locale) })}</span>
          </section>
          <section className="p-6 bg-paper border-2 border-ink flex flex-col gap-3">
            <h2 className="m-0 font-display text-3xl">{t("kycH")}</h2>
            <ul className="list-none m-0 p-0">
              {flags.map(([k, v]) => (
                <li key={k} className="flex justify-between py-2 border-b border-dashed border-line last:border-0">
                  <span>{t(k)}</span>
                  <strong className={v ? "text-teal" : "text-muted"}>{v ? t("yes") : t("no")}</strong>
                </li>
              ))}
            </ul>
            <p className="m-0 text-[13px] text-muted leading-[1.8]">🔒 {t("kycNote")}</p>
          </section>
        </div>
      </div>
    </>
  );
}
