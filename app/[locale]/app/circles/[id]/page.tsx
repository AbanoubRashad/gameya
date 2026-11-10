import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { Link } from "@/i18n/navigation";
import { PayButton } from "@/components/PayButton";
import { Stamp, STAMP_COLORS } from "@/components/Stamp";
import { btn, cx } from "@/lib/cx";
import { dayMonth, daysBetween, formatEGP, formatNumber, formatPct, money, monthName, monthYear, type Locale } from "@/lib/format";
import { getCircleDetail, type CircleDetail } from "@/lib/queries";

export async function generateMetadata({ params }: { params: Promise<{ locale: string; id: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("app"), robots: { index: false } };
}

const b = (chunks: React.ReactNode) => <strong>{chunks}</strong>;
const TILTS = [-4, 3, -2, 5, -5, 2, -3, 4, -1, 3, -4, 2];

export default async function CirclePage({ params }: { params: Promise<{ locale: Locale; id: string }> }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const user = (await currentUser())!;
  const c = await getCircleDetail(id, user.id);
  if (!c) notFound();
  const t = await getTranslations("circle");
  const tx = await getTranslations("appX");
  const num = (x: number) => formatNumber(x, locale);
  const ordinals = t.raw("ordinals") as string[];
  const myCurrent = c.me.installments.find((i) => i.monthIndex === c.ledgerRound);
  const myCurrentUnpaid = c.status !== "FORMING" && myCurrent && ["DUE", "LATE", "COVERED"].includes(myCurrent.status);
  const lateUnpaid = c.me.installments.find((i) => ["LATE", "COVERED"].includes(i.status));
  const payTarget = lateUnpaid ?? (myCurrentUnpaid ? myCurrent : undefined);

  return (
    <>
      <div className="flex flex-wrap justify-between items-end gap-4">
        <div className="flex flex-col gap-[6px]">
          <Link href="/app" className="text-sm font-bold min-h-11 inline-flex items-center">
            {t("back")}
          </Link>
          <h1 className="m-0 font-display text-[clamp(40px,7vw,60px)] leading-[1.2]">{t("h1", { name: c.name })}</h1>
          <span className="text-[15px] text-muted">
            {t("sub", { n: num(c.months), inst: money(Math.floor(c.payoutAmount / c.months), locale) })}
          </span>
        </div>
        <div className="flex flex-wrap gap-[10px] items-start">
          <a href={`/api/contract/${c.me.membershipId}?locale=${locale}`} className={btn("outline", "md", "bg-cream")} download>
            {t("contract")}
          </a>
          {payTarget ? (
            <PayButton installmentId={payTarget.id} label={t("payMonth", { month: monthName(payTarget.dueDate, locale) })} />
          ) : (
            c.status === "ACTIVE" && <span className={btn("ghost", "md", "text-teal")}>{t("paid")}</span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-8 items-start">
        <Building c={c} locale={locale} />

        <section aria-label={t("ledgerLabel", { month: monthName(c.me.installments[c.ledgerRound - 1]?.dueDate ?? c.startDate, locale) })} className="flex-[1_1_460px] min-w-0 flex flex-col gap-5">
          {c.status === "FORMING" ? (
            <div className="p-6 bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] flex flex-col gap-3">
              <span className="font-display text-3xl">{t("formingH")}</span>
              <p className="m-0 leading-[1.9]">{t("formingP", { left: num(c.months - c.filled) })}</p>
            </div>
          ) : (
            <Ledger c={c} locale={locale} />
          )}

          <div className="on-dark px-6 py-5 bg-teal text-cream border-2 border-ink flex gap-4 items-center">
            <span aria-hidden className="w-[52px] h-[52px] shrink-0 rounded-full bg-mustard text-ink font-display text-[26px] flex items-center justify-center">
              {num(c.me.slot)}
            </span>
            <span className="text-[15px] leading-[1.8]">
              {t.rich("yourSlot", {
                ordinal: ordinals[c.me.slot - 1] ?? num(c.me.slot),
                month: c.me.payoutDate ? monthName(c.me.payoutDate, locale) : "",
                amount: money(c.payoutAmount, locale),
                when:
                  c.me.payoutStatus === "SENT"
                    ? t("whenDone")
                    : t("whenRounds", { n: Math.max(0, c.me.slot - Math.max(c.round, 1)), d: num(Math.max(0, c.me.slot - Math.max(c.round, 1))) }),
                fee:
                  c.me.kind === "early"
                    ? t("feeEarly", { pct: formatPct(c.me.feePct, locale, false) })
                    : c.me.kind === "late"
                      ? t("feeLate", { pct: formatPct(c.me.feePct, locale, false) })
                      : t("feeNone"),
                b,
                em: (ch) => <strong className="text-mustard">{ch}</strong>,
              })}
            </span>
          </div>

          {c.receiverName && c.status === "ACTIVE" && (
            <p className="m-0 text-[13px] text-muted leading-[1.8]">{t("guarantee", { name: c.receiverName })}</p>
          )}

          <details className="group border-2 border-ink bg-paper">
            <summary className="min-h-12 px-5 flex items-center justify-between font-bold list-none">
              {tx("myInstallments")}
              <span aria-hidden className="font-display text-2xl text-terracotta transition-transform group-open:rotate-45">+</span>
            </summary>
            <div className="overflow-x-auto px-5 pb-5">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="text-start text-muted">
                    <th className="text-start py-2 font-semibold">{tx("month")}</th>
                    <th className="text-start py-2 font-semibold">{tx("due")}</th>
                    <th className="text-start py-2 font-semibold">{tx("amountCol")}</th>
                    <th className="text-start py-2 font-semibold">{tx("statusCol")}</th>
                  </tr>
                </thead>
                <tbody>
                  {c.me.installments.map((i) => (
                    <tr key={i.id} className="border-t border-dashed border-line" data-testid="my-installment">
                      <td className="py-2">{num(i.monthIndex)}</td>
                      <td className="py-2">{dayMonth(i.dueDate, locale)}</td>
                      <td className="py-2 font-bold">{money(i.amount, locale, i.amount % 100 ? 2 : 0)}</td>
                      <td className="py-2" style={{ color: STAMP_COLORS[i.status as keyof typeof STAMP_COLORS] }}>
                        <StatusWord status={i.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </section>
      </div>
    </>
  );
}

async function StatusWord({ status }: { status: string }) {
  const t = await getTranslations("circle");
  const map: Record<string, string> = { PAID: "stampPaid", DUE: "stampDue", LATE: "stampDue", PROCESSING: "stampReview", COVERED: "stampCovered" };
  return <>{t(map[status] ?? "stampDue")}</>;
}

async function Building({ c, locale }: { c: CircleDetail; locale: Locale }) {
  const t = await getTranslations("circle");
  const tx = await getTranslations("appX");
  const num = (x: number) => formatNumber(x, locale);
  const floors = [...c.floors].reverse();
  return (
    <section
      aria-label={t("floorsLabel")}
      className="flex-[1_1_520px] min-w-0 relative pt-[70px] px-3 sm:px-[26px] bg-brick border-[3px] border-ink rounded-t-[220px]"
    >
      <div aria-hidden className="absolute top-[18px] left-1/2 -ml-[60px] w-[120px] h-9 border-[3px] border-b-0 border-ink rounded-t-[60px] bg-mustard" />
      <ol className="flex flex-col gap-[10px] list-none m-0 p-0">
        {floors.map((f) => {
          const isNow = c.status === "ACTIVE" && f.position === c.round && f.payoutStatus !== "SENT";
          const done = f.payoutStatus === "SENT";
          const mine = f.isMe && !done && !isNow;
          const style = isNow
            ? { row: "bg-mustard text-ink", win: "bg-ink" }
            : mine
              ? { row: "bg-paper text-terracotta", win: "bg-terracotta" }
              : done
                ? { row: "bg-cream text-ink", win: "bg-teal" }
                : { row: "bg-sand text-muted", win: "bg-line" };
          const month = f.payoutDate ? monthYear(f.payoutDate, locale) : "";
          const status = isNow ? t("statusNow") : done ? t("statusPaid") : mine ? t("statusYours") : t("statusNext");
          return (
            <li
              key={f.position}
              aria-current={isNow ? "step" : undefined}
              className={cx("flex items-center gap-[14px] px-[14px] py-[10px] border-2 border-ink", style.row, isNow && "shadow-[0_0_0_3px_#2A1E17]")}
            >
              <span className={cx("w-11 h-[52px] shrink-0 border-2 border-ink rounded-t-[22px] flex items-center justify-center font-display text-xl text-cream", style.win)}>
                {num(f.position)}
              </span>
              <div className="flex-1 min-w-0 flex flex-col gap-[2px]">
                <span className="font-bold text-base truncate">
                  {f.name ? (
                    <>
                      {f.name}
                      {f.isMe && ` ${t("youSuffix")}`}
                    </>
                  ) : (
                    <span className="text-muted">{tx("empty")}</span>
                  )}
                </span>
                <span className="text-[13px] opacity-85">{isNow ? t("collectingNow", { month }) : month}</span>
              </div>
              <span className={cx("text-[13px] font-bold whitespace-nowrap", isNow && "animate-pulse motion-reduce:animate-none")}>{status}</span>
            </li>
          );
        })}
      </ol>
      <div aria-hidden className="h-[26px] mt-[14px] -mx-3 sm:-mx-[26px] bg-ink" />
    </section>
  );
}

async function Ledger({ c, locale }: { c: CircleDetail; locale: Locale }) {
  const t = await getTranslations("circle");
  const num = (x: number) => formatNumber(x, locale);
  const ordinals = t.raw("ordinals") as string[];
  const today = new Date();
  const paid = c.ledger.filter((r) => r.status === "PAID").sort((a, b) => (a.paidAt?.getTime() ?? 0) - (b.paidAt?.getTime() ?? 0));
  const others = c.ledger.filter((r) => r.status !== "PAID");
  const order = { PROCESSING: 0, COVERED: 1, LATE: 2, DUE: 3 } as Record<string, number>;
  others.sort((a, b) => order[a.status] - order[b.status]);
  const visible = [...paid.slice(-2), ...others];
  const hidden = paid.slice(0, -2);
  const collected = c.ledger.filter((r) => r.status === "PAID" || r.status === "COVERED").reduce((s, r) => s + r.potShare, 0);
  const paidCount = paid.length;

  const row = (r: (typeof c.ledger)[number], i: number) => {
    const stampKey = { PAID: "stampPaid", PROCESSING: "stampReview", COVERED: "stampCovered" }[r.status as string] ?? "stampDue";
    let when = "";
    if ((r.status === "PAID" || r.status === "PROCESSING") && r.paidAt) when = dayMonth(r.paidAt, locale);
    else if (r.dueDate && daysBetween(r.dueDate, today) > 0) when = t("lateBy", { n: daysBetween(r.dueDate, today), d: num(daysBetween(r.dueDate, today)) });
    else if (r.dueDate) when = t("dueOn", { date: dayMonth(r.dueDate, locale) });
    return (
      <li key={r.name + i} className="flex items-center gap-3 py-[10px] border-b border-dashed border-line" data-testid="ledger-row">
        <span className={cx("flex-1 text-[15px] font-semibold", r.isMe && "text-terracotta")}>{r.name}</span>
        <span className="text-[13px] text-muted">{when}</span>
        <Stamp color={STAMP_COLORS[r.status as keyof typeof STAMP_COLORS]} tilt={TILTS[i % TILTS.length]}>
          {t(stampKey)}
        </Stamp>
      </li>
    );
  };

  return (
    <div className="px-5 py-6 sm:px-[26px] bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] flex flex-col gap-[14px]">
      <div className="flex flex-wrap justify-between items-baseline gap-2 border-b-2 border-dashed border-ink pb-[10px]">
        <span className="font-display text-[30px]">{t("ledgerH", { ordinal: ordinals[c.ledgerRound - 1] ?? num(c.ledgerRound) })}</span>
        {c.receiverName && <span className="text-sm">{t.rich("receiver", { name: c.receiverName, b })}</span>}
      </div>
      <div className="flex justify-between text-[15px]">
        <span>{t.rich("collected", { got: formatEGP(collected, locale), total: formatEGP(c.payoutAmount, locale), b })}</span>
        <span>{t("countOf", { paid: num(paidCount), n: num(c.ledger.length) })}</span>
      </div>
      <div className="flex gap-1" aria-hidden>
        <span className="h-3 bg-teal transition-all" style={{ flex: Math.max(collected, 1) }} />
        <span className="h-3 bg-sand" style={{ flex: Math.max(c.payoutAmount - collected, 0) }} />
      </div>
      <ul className="list-none m-0 p-0">{visible.map(row)}</ul>
      {hidden.length > 0 && (
        <details className="group">
          <summary className="text-sm text-muted min-h-11 flex items-center gap-1 list-none">
            {t("morePaid", { n: num(hidden.length) })} ·{" "}
            <span className="text-terracotta underline font-semibold group-open:hidden">{t("seeAll")}</span>
            <span className="text-terracotta underline font-semibold hidden group-open:inline">{t("hideAll")}</span>
          </summary>
          <ul className="list-none m-0 p-0">{hidden.map((r, i) => row(r, i + visible.length))}</ul>
        </details>
      )}
    </div>
  );
}
