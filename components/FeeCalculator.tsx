"use client";

import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { buildSchedule, slotFeePct, summarize } from "@/lib/fees";
import { FEES } from "@/config/fees";
import { formatEGP, formatNumber, formatPct, monthName, type Locale } from "@/lib/format";
import { btn, cx } from "@/lib/cx";

const EGP = 100;

export function slotColors(pct: number, on: boolean) {
  if (on) return "bg-ink text-cream";
  if (pct > 0) return "bg-blush text-ink";
  if (pct < 0) return "bg-mint text-ink";
  return "bg-cream text-ink";
}

export function FeeCalculator({ startISO }: { startISO: string }) {
  const t = useTranslations("how");
  const c = useTranslations("common");
  const locale = useLocale() as Locale;
  const [amount, setAmount] = useState(20000);
  const [n, setN] = useState(10);
  const [slotRaw, setSlot] = useState(2);
  const slot = Math.min(slotRaw, n);
  const start = useMemo(() => new Date(startISO), [startISO]);

  const schedule = useMemo(() => buildSchedule({ amount: amount * EGP, n, slot, startDate: start }), [amount, n, slot, start]);
  const s = summarize(schedule, slot);
  const ar = (p: number) => formatEGP(p, locale);
  const num = (x: number) => formatNumber(x, locale);
  const pctTxt = formatPct(s.feePct, locale, false);

  let rule: string, firstLabel: string, restLabel: string, first: string, rest: string;
  if (s.kind === "early") {
    rule = t("ruleEarly", { pct: pctTxt, fee: `${ar(s.feeTotal)} ${c("egp")}`, slot: num(slot) });
    firstLabel = t("firstEarly", { slot: num(slot) });
    restLabel = slot < n ? t("restEarly", { from: num(slot + 1), to: num(n) }) : t("restNone");
    first = ar(s.firstInstallment);
    rest = ar(s.restInstallment);
  } else if (s.kind === "late") {
    rule = t("ruleLate", { pct: pctTxt });
    firstLabel = t("firstLate");
    restLabel = t("restLate");
    first = ar(s.firstInstallment);
    rest = ar(s.feeTotal);
  } else {
    rule = t("ruleMiddle");
    firstLabel = t("firstMiddle");
    restLabel = t("restMiddle");
    first = ar(s.firstInstallment);
    rest = ar(0);
  }

  const maxInst = Math.max(...schedule.installments.map((i) => i.amount));
  const pill = (on: boolean) =>
    cx("h-[46px] px-[18px] rounded-full border-2 border-ink font-bold text-[15px] transition-colors", on ? "bg-ink text-cream" : "bg-cream text-ink hover:bg-sand");

  return (
    <section
      aria-label={t("calcLabel")}
      className="flex flex-wrap border-[3px] border-ink shadow-[10px_10px_0_#1F5B5B] mb-[72px] bg-paper"
    >
      <div className="flex-[1_1_560px] min-w-0 p-5 sm:p-8 flex flex-col gap-[26px] border-b-[3px] lg:border-b-0 lg:border-e-[3px] border-ink">
        <h2 className="m-0 font-display text-[38px]">{t("calcH2")}</h2>

        <fieldset className="flex flex-col gap-[10px] border-0 p-0 m-0">
          <legend className="font-bold mb-[10px]">{t("q1")}</legend>
          <div className="flex flex-wrap gap-2">
            {FEES.amounts.map((a) => (
              <button key={a} type="button" aria-pressed={a === amount} onClick={() => setAmount(a)} className={pill(a === amount)}>
                {num(a)}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-[10px] border-0 p-0 m-0">
          <legend className="font-bold mb-[10px]">{t("q2")}</legend>
          <div className="flex flex-wrap gap-2">
            {FEES.durations.map((m) => (
              <button key={m} type="button" aria-pressed={m === n} onClick={() => setN(m)} className={cx(pill(m === n), "px-[22px]")}>
                {c("months", { n: num(m) })}
              </button>
            ))}
          </div>
        </fieldset>

        <fieldset className="flex flex-col gap-[10px] border-0 p-0 m-0">
          <legend className="font-bold mb-[10px]">{t("q3")}</legend>
          <div className="flex flex-wrap gap-[6px]">
            {Array.from({ length: n }, (_, i) => i + 1).map((k) => {
              const p = slotFeePct(n, k);
              const on = k === slot;
              return (
                <button
                  key={k}
                  type="button"
                  aria-pressed={on}
                  aria-label={c("slotN", { n: k })}
                  onClick={() => setSlot(k)}
                  className={cx(
                    "w-[52px] h-[62px] border-2 border-ink rounded-t-[26px] font-display text-xl flex flex-col items-center justify-center leading-tight transition-transform hover:-translate-y-[3px]",
                    slotColors(p, on),
                  )}
                >
                  {num(k)}
                  <span className="font-body text-[10px] font-semibold">{p === 0 ? c("free") : formatPct(p, locale)}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-4 text-[13px]">
            <span className="flex items-center gap-[6px]"><span className="w-[14px] h-[14px] bg-blush border border-ink" />{t("legendFee")}</span>
            <span className="flex items-center gap-[6px]"><span className="w-[14px] h-[14px] bg-cream border border-ink" />{t("legendFree")}</span>
            <span className="flex items-center gap-[6px]"><span className="w-[14px] h-[14px] bg-mint border border-ink" />{t("legendDisc")}</span>
          </div>
        </fieldset>
      </div>

      <div className="on-dark flex-[1_1_380px] min-w-0 p-5 sm:p-8 bg-teal text-cream flex flex-col gap-4" aria-live="polite">
        <span className="text-[15px]">
          {t("payIn")} <strong>{t("payMonth", { month: monthName(s.payoutDate, locale), slot: num(slot) })}</strong>
        </span>
        <span className="font-display text-[clamp(44px,8vw,64px)] leading-none text-mustard">
          {num(amount)} {c("egp")}
        </span>
        <div className="px-[14px] py-3 border-2 border-dashed border-cream text-[15px] leading-[1.8]">{rule}</div>
        <dl className="flex flex-col gap-[10px] text-[15px] m-0">
          <div className="flex justify-between gap-3 border-b border-teal-line pb-2">
            <dt>{firstLabel}</dt>
            <dd className="m-0 font-bold">{first} {c("egp")}</dd>
          </div>
          <div className="flex justify-between gap-3 border-b border-teal-line pb-2">
            <dt>{restLabel}</dt>
            <dd className="m-0 font-bold">{rest} {c("egp")}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>{t("total")}</dt>
            <dd className="m-0 font-bold">{ar(s.totalPaid)} {c("egp")}</dd>
          </div>
        </dl>

        {/* Month-by-month strip: bar height = installment, the basket marks your payout month. */}
        <div aria-hidden className="flex items-end gap-[3px] h-[72px] pt-4">
          {schedule.installments.map((ins) => (
            <div key={ins.monthIndex} className="flex-1 flex flex-col items-center justify-end h-full gap-1">
              {ins.monthIndex === slot && <span className="text-mustard text-xs leading-none">⬇</span>}
              <span
                className={cx("block w-full transition-all duration-300", ins.monthIndex === slot ? "bg-mustard" : "bg-cream/70")}
                style={{ height: `${Math.max(18, (ins.amount / maxInst) * 100) * 0.42}px` }}
              />
            </div>
          ))}
        </div>

        <Link
          href={{ pathname: "/join", query: { amount, n, slot, step: 3 } }}
          className={btn("mustard", "lg", "mt-auto w-full h-[54px]")}
        >
          {t("cta")}
        </Link>
        <span className="text-xs text-teal-text">{c("demoNote")}</span>
      </div>
    </section>
  );
}
