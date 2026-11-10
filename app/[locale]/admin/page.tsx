import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { Link, redirect } from "@/i18n/navigation";
import { CronRunner } from "@/components/CronRunner";
import { DemoBanner } from "@/components/DemoBanner";
import { db } from "@/lib/db";
import { cx } from "@/lib/cx";
import { dayMonth, daysBetween, formatNumber, money, type Locale } from "@/lib/format";
import { currentRound } from "@/lib/queries";
import { toggleFailureAction } from "@/lib/admin-actions";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("admin"), robots: { index: false } };
}

const th = "text-start py-2 px-3 font-semibold text-muted whitespace-nowrap";
const td = "py-2 px-3 border-t border-dashed border-line whitespace-nowrap";

export default async function AdminPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await currentUser();
  if (!session) redirect({ href: "/login?next=/admin", locale });
  const me = await db.user.findUnique({ where: { id: session!.id }, select: { role: true } });
  if (me?.role !== "ADMIN") notFound();

  const t = await getTranslations("admin");
  const st = await getTranslations("status");
  const c = await getTranslations("common");
  const num = (x: number) => formatNumber(x, locale);
  const now = new Date();

  const [circles, overdue, reserve, reserveSums, users] = await Promise.all([
    db.circle.findMany({ orderBy: { createdAt: "asc" }, include: { _count: { select: { memberships: true } } } }),
    db.installment.findMany({
      where: { status: { in: ["LATE", "COVERED"] } },
      orderBy: { dueDate: "asc" },
      include: { membership: { include: { user: { select: { name: true } }, circle: { select: { name: true } } } } },
    }),
    db.reserveEntry.findMany({ orderBy: { at: "desc" }, take: 25, include: { circle: { select: { name: true } } } }),
    db.reserveEntry.groupBy({ by: ["circleId"], _sum: { amount: true } }),
    db.user.findMany({ orderBy: { createdAt: "asc" }, include: { credit: true } }),
  ]);
  const balanceOf = (id: string) => reserveSums.find((r) => r.circleId === id)?._sum.amount ?? 0;
  const total = reserveSums.reduce((s, r) => s + (r._sum.amount ?? 0), 0);

  return (
    <div className="min-h-screen bg-cream text-ink">
      <DemoBanner />
      <header className="border-b-2 border-ink">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="font-display text-4xl leading-none text-terracotta no-underline">
            {c("brand")}
          </Link>
          <Link href="/app" className="font-bold min-h-11 inline-flex items-center">
            → /app
          </Link>
        </div>
      </header>
      <main id="main" className="max-w-[1240px] mx-auto px-4 sm:px-8 py-10 flex flex-col gap-10">
        <div className="flex flex-wrap justify-between items-end gap-6">
          <div>
            <h1 className="m-0 font-display text-[clamp(40px,7vw,60px)]">{t("h1")}</h1>
            <span className="text-sm text-muted">{t("devOnly")}</span>
          </div>
          <CronRunner today={now.toISOString().slice(0, 10)} />
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="m-0 font-display text-3xl border-b-2 border-ink pb-2">{t("circles")}</h2>
          <div className="overflow-x-auto bg-paper border-2 border-ink">
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr>
                  <th className={th}>#</th>
                  <th className={th}>{c("brand")}</th>
                  <th className={th}>{t("users")}</th>
                  <th className={th}>{st("ACTIVE")}</th>
                  <th className={th}>{t("balance")}</th>
                </tr>
              </thead>
              <tbody>
                {circles.map((ci, i) => (
                  <tr key={ci.id}>
                    <td className={td}>{num(i + 1)}</td>
                    <td className={td}>
                      <strong>{ci.name}</strong> · {money(ci.payoutAmount, locale)} · {c("months", { n: num(ci.months) })}
                    </td>
                    <td className={td}>
                      {num(ci._count.memberships)} / {num(ci.months)}
                    </td>
                    <td className={td}>
                      {st(ci.status)}
                      {ci.status === "ACTIVE" && ` · ${num(currentRound(ci, now))}`}
                    </td>
                    <td className={cx(td, balanceOf(ci.id) < 0 && "text-terracotta font-bold")}>{money(balanceOf(ci.id), locale)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex flex-wrap gap-8 items-start">
          <section className="flex-[1_1_460px] min-w-0 flex flex-col gap-3">
            <h2 className="m-0 font-display text-3xl border-b-2 border-ink pb-2">{t("overdue")}</h2>
            {overdue.length === 0 ? (
              <p className="text-muted">{t("none")}</p>
            ) : (
              <ul className="list-none m-0 p-0 bg-paper border-2 border-ink">
                {overdue.map((i) => (
                  <li key={i.id} className="flex flex-wrap gap-3 justify-between px-4 py-3 border-b border-dashed border-line last:border-0 text-sm">
                    <span>
                      <strong>{i.membership.user.name}</strong> · {i.membership.circle.name} · {num(i.monthIndex)}
                    </span>
                    <span>
                      {money(i.amount, locale)} · {dayMonth(i.dueDate, locale)} (+{num(Math.max(0, daysBetween(i.dueDate, now)))})
                    </span>
                    <strong className={i.status === "COVERED" ? "text-muted" : "text-terracotta"}>{st(i.status)}</strong>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="flex-[1_1_460px] min-w-0 flex flex-col gap-3">
            <h2 className="m-0 font-display text-3xl border-b-2 border-ink pb-2 flex justify-between gap-3">
              {t("reserve")}
              <span className={cx("text-xl", total < 0 ? "text-terracotta" : "text-teal")}>{money(total, locale)}</span>
            </h2>
            <ul className="list-none m-0 p-0 bg-paper border-2 border-ink">
              {reserve.map((r) => (
                <li key={r.id} className="flex flex-wrap gap-3 justify-between px-4 py-2 border-b border-dashed border-line last:border-0 text-sm">
                  <span>
                    {st(r.reason)} · {r.circle.name}
                  </span>
                  <span className="text-muted">{dayMonth(r.at, locale)}</span>
                  <strong className={r.amount < 0 ? "text-terracotta" : "text-teal"}>
                    {r.amount < 0 ? "−" : "+"}
                    {money(Math.abs(r.amount), locale)}
                  </strong>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <section className="flex flex-col gap-3">
          <h2 className="m-0 font-display text-3xl border-b-2 border-ink pb-2">{t("users")}</h2>
          <ul className="list-none m-0 p-0 grid grid-cols-[repeat(auto-fit,minmax(min(280px,100%),1fr))] gap-3">
            {users.map((u) => (
              <li key={u.id} className="p-4 bg-paper border-2 border-ink flex items-center justify-between gap-3">
                <span className="flex flex-col">
                  <strong>{u.name}</strong>
                  <span className="text-xs text-muted" dir="ltr">
                    {u.phone} · {u.credit?.score ?? 70}
                  </span>
                </span>
                <form action={toggleFailureAction}>
                  <input type="hidden" name="userId" value={u.id} />
                  <button
                    type="submit"
                    aria-pressed={u.forcePaymentFailure}
                    aria-label={`${t("forceFail")}: ${u.name}`}
                    className={cx(
                      "min-h-11 px-3 rounded-full border-2 text-xs font-bold",
                      u.forcePaymentFailure ? "bg-terracotta text-cream border-ink" : "bg-cream text-ink border-ink",
                    )}
                  >
                    {u.forcePaymentFailure ? t("forceOn") : t("forceOff")}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
