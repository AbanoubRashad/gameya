"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { LoginForm } from "@/components/LoginForm";
import { buildSchedule, approxInstallment, isEarlyLocked, slotFeePct, summarize } from "@/lib/fees";
import { FEES } from "@/config/fees";
import { dayMonth, formatEGP, formatNumber, formatPct, money, monthName, type Locale } from "@/lib/format";
import { confirmJoinAction, markKycUpload, saveJoinDraft, type ConfirmResult, type KycState } from "@/lib/join-actions";
import { PAYMENT_METHODS, UPLOAD_MAX_BYTES, UPLOAD_TYPES, type PaymentMethodId } from "@/lib/validation";
import { btn, cx } from "@/lib/cx";

export interface WizardProps {
  initial: { amount: number; n: number; slot: number; pay: PaymentMethodId; step: number };
  startISO: string;
  taken: number[];
  referralCode?: string;
  user: null | {
    name: string;
    kyc: KycState;
    maxPayout: number;
    address: { governorate: string; area: string; line: string };
    agree: boolean;
    referralLink: string;
  };
}

const EGP = 100;
const sel = (on: boolean) => (on ? "bg-ink text-cream" : "bg-cream text-ink hover:bg-sand");
const field = "h-12 border-2 border-ink bg-cream px-3 text-[15px] w-full focus:bg-paper";

export function JoinWizard({ initial, startISO, taken, user, referralCode }: WizardProps) {
  const t = useTranslations("join");
  const tx = useTranslations("joinX");
  const c = useTranslations("common");
  const tl = useTranslations("login");
  const locale = useLocale() as Locale;
  const router = useRouter();
  const pathname = usePathname();
  const [, startNav] = useTransition();
  const [confirming, startConfirm] = useTransition();

  const [amount, setAmount] = useState(initial.amount);
  const [n, setN] = useState(initial.n);
  const [slotRaw, setSlot] = useState(initial.slot);
  const [pay, setPay] = useState<PaymentMethodId>(initial.pay);
  // Local KYC updates win; otherwise use the server's (it appears after the inline login refreshes the page).
  const [kycLocal, setKyc] = useState<KycState | null>(null);
  const kyc = kycLocal ?? user?.kyc ?? null;
  const [address, setAddress] = useState(
    user?.address.governorate || user?.address.area || user?.address.line
      ? user.address
      : { governorate: t("govDefault"), area: t("areaDefault"), line: "" },
  );
  const [agree, setAgree] = useState(user?.agree ?? false);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const [result, setResult] = useState<ConfirmResult | null>(null);
  const [copied, setCopied] = useState(false);
  const slot = Math.min(slotRaw, n);

  // Steps 5+ need a login; steps 6+ need the ID flags.
  let step = initial.step;
  if (step > 5 && (!user || !kyc?.front || !kyc?.back)) step = 5;
  const done = result?.ok === true;

  // Keep choices in the URL (shareable, survives the login refresh).
  function go(next: Partial<{ step: number; amount: number; n: number; slot: number; pay: string }>) {
    const q = { step, amount, n, slot, pay, ...(referralCode ? { ref: referralCode } : {}), ...next };
    startNav(() => router.replace({ pathname, query: q as Record<string, string | number> }, { scroll: false }));
  }
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
  }, [step, done]);

  const start = useMemo(() => new Date(startISO), [startISO]);
  const schedule = useMemo(() => buildSchedule({ amount: amount * EGP, n, slot, startDate: start }), [amount, n, slot, start]);
  const s = summarize(schedule, slot);
  const num = (x: number) => formatNumber(x, locale);
  const pctTxt = formatPct(s.feePct, locale, false);
  const payMonth = `${monthName(s.payoutDate, locale)} (${c("slotN", { n: num(slot) })})`;

  let feeLabel: string, feeTxt: string, instLabel: string, rule: string;
  if (s.kind === "early") {
    feeLabel = t("fee", { pct: pctTxt });
    feeTxt = money(s.feeTotal, locale);
    instLabel = t("instFirstEarly", { slot: num(slot) });
    rule = t("ruleEarly", { slot: num(slot), base: money(approxInstallment(amount * EGP, n), locale) });
  } else if (s.kind === "late") {
    feeLabel = t("disc", { pct: pctTxt });
    feeTxt = money(s.feeTotal, locale);
    instLabel = t("instLate");
    rule = t("ruleLate");
  } else {
    feeLabel = t("feeFree");
    feeTxt = c("free");
    instLabel = t("instMiddle");
    rule = t("ruleMiddle");
  }
  const instFirstTxt = money(s.firstInstallment, locale);
  const payNames = (id: PaymentMethodId) => (t.raw(`pay.${id}`) as [string, string]);

  const early = isEarlyLocked(slot);
  const unlocked = !!kyc?.unlocked || (!!kyc?.extra && (kyc?.score ?? 0) >= FEES.earlyUnlockScore);
  const lockWarn = early && !unlocked;
  const overLimit = !!user && amount * EGP > user.maxPayout;
  const addressOk = address.governorate.trim().length >= 2 && address.area.trim().length >= 2 && address.line.trim().length >= 4;

  let canNext = true;
  if (step === 1) canNext = !overLimit;
  if (step === 3) canNext = !taken.includes(slot);
  if (step === 5) canNext = !!user && !!kyc?.front && !!kyc?.back && !lockWarn;
  if (step === 6) canNext = agree && addressOk;

  async function onFile(kind: "front" | "back" | "extra", file: File | undefined, input: HTMLInputElement) {
    setFileErr(null);
    if (!file) return;
    const okType = UPLOAD_TYPES.includes(file.type);
    const okSize = file.size > 0 && file.size <= UPLOAD_MAX_BYTES;
    input.value = ""; // discard: the file never leaves the browser
    if (!okType || !okSize) {
      setFileErr(t("fileErr"));
      return;
    }
    const r = await markKycUpload({ kind });
    if (r.ok && r.kyc) setKyc(r.kyc);
  }

  function persistDraft(nextAgree = agree) {
    if (user) void saveJoinDraft({ address, agree: nextAgree });
  }

  function confirm() {
    startConfirm(async () => {
      const r = await confirmJoinAction({ amount, n, slot, pay, address, agree: true, referralCode });
      setResult(r);
      if (r.ok) router.refresh();
    });
  }

  function next() {
    if (!canNext) return;
    if (step === 6) persistDraft();
    if (step === 7) confirm();
    else go({ step: step + 1 });
  }

  const errorText = (r: ConfirmResult) => {
    if (r.ok) return "";
    switch (r.error) {
      case "slot_taken":
        return t("errSlotTaken");
      case "kyc_missing":
        return t("errKyc");
      case "slot_locked":
        return t("errLocked");
      case "amount_over_limit":
        return tx("errMax", { max: money(r.max ?? 0, locale) });
      default:
        return t("errGeneric");
    }
  };

  const labels = t.raw("labels") as string[];
  const h1 = "m-0 font-display text-[clamp(36px,6vw,48px)] leading-[1.3] outline-none";

  return (
    <>
      <header className="border-b-2 border-ink">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="font-display text-4xl leading-none text-terracotta no-underline">
            {c("brand")}
          </Link>
          <span className="text-[15px] font-bold" aria-live="polite">
            {done ? t("done") : t("stepCounter", { n: num(step) })}
          </span>
          <Link href="/" className="text-[15px] font-bold min-h-11 inline-flex items-center">
            {t("exit")}
          </Link>
        </div>
      </header>

      <main id="main" className="max-w-[1240px] mx-auto px-4 sm:px-8 pt-8 pb-16 flex flex-wrap gap-7 items-start">
        <nav aria-label={t("stepsLabel")} className="flex-[1_1_220px] min-w-0">
          <ol className="list-none m-0 p-0 flex lg:flex-col gap-[6px] overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
            {labels.map((label, i) => {
              const k = i + 1;
              const cur = k === step && !done;
              const past = k < step || done;
              return (
                <li
                  key={label}
                  aria-current={cur ? "step" : undefined}
                  className={cx("flex items-center gap-[10px] px-[10px] py-2 border-2 shrink-0", cur ? "bg-paper border-ink" : "border-transparent")}
                >
                  {past && !done ? (
                    <button
                      type="button"
                      onClick={() => go({ step: k })}
                      className="flex items-center gap-[10px] bg-transparent border-0 p-0 text-ink"
                      aria-label={`${label} ✓`}
                    >
                      <Win num={num(k)} color="bg-teal" />
                      <span className="text-sm font-medium hidden sm:inline">{label}</span>
                    </button>
                  ) : (
                    <>
                      <Win num={num(k)} color={past ? "bg-teal" : cur ? "bg-terracotta" : "bg-line"} />
                      <span className={cx("text-sm hidden sm:inline", cur ? "font-bold" : "font-medium")}>{label}</span>
                    </>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        <section className="flex-[999_1_520px] min-w-0 px-5 py-7 sm:px-9 sm:py-8 bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] flex flex-col gap-6 min-h-[560px]">
          {step === 1 && (
            <div className="flex flex-col gap-[18px]">
              <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s1h")}</h1>
              <p className="m-0 leading-[1.9]">{t("s1p")}</p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(150px,100%),1fr))] gap-3">
                {FEES.amounts.map((a) => (
                  <button
                    key={a}
                    type="button"
                    aria-pressed={a === amount}
                    onClick={() => {
                      setAmount(a);
                      go({ amount: a });
                    }}
                    className={cx("h-[84px] border-2 border-ink rounded-t-[60px] font-display text-[30px] transition-transform hover:-translate-y-1", sel(a === amount))}
                  >
                    {num(a)}
                  </button>
                ))}
              </div>
              {overLimit && (
                <p role="alert" className="m-0 px-[14px] py-3 bg-alert border-2 border-terracotta text-sm leading-[1.8]">
                  {tx("errMax", { max: money(user!.maxPayout, locale) })}
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col gap-[18px]">
              <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s2h")}</h1>
              <p className="m-0 leading-[1.9]">{t("s2p")}</p>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-[14px]">
                {FEES.durations.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={m === n}
                    onClick={() => {
                      setN(m);
                      go({ n: m, slot: Math.min(slot, m) });
                    }}
                    className={cx("px-4 py-[22px] border-2 border-ink flex flex-col items-center gap-[6px]", sel(m === n))}
                  >
                    <span className="font-display text-[40px] leading-none">{c("months", { n: num(m) })}</span>
                    <span className="text-sm">{t("approx", { inst: money(approxInstallment(amount * EGP, m), locale) })}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="flex flex-col gap-[18px]">
              <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s3h")}</h1>
              <p className="m-0 leading-[1.9]">{t("s3p")}</p>
              <div className="flex flex-wrap gap-2">
                {Array.from({ length: n }, (_, i) => i + 1).map((k) => {
                  const p = slotFeePct(n, k);
                  const on = k === slot;
                  const isTaken = taken.includes(k);
                  const base = p > 0 ? "bg-blush text-ink" : p < 0 ? "bg-mint text-ink" : "bg-cream text-ink";
                  const tag = isTaken ? c("taken") : isEarlyLocked(k) && !unlocked ? c("needsDoc") : p === 0 ? c("free") : formatPct(p, locale);
                  const month = monthName(buildSchedule({ amount: 100, n, slot: k, startDate: start }).payoutDate, locale);
                  return (
                    <button
                      key={k}
                      type="button"
                      aria-pressed={on}
                      aria-disabled={isTaken}
                      disabled={isTaken}
                      aria-label={`${c("slotN", { n: k })} · ${month} · ${tag}`}
                      onClick={() => {
                        setSlot(k);
                        go({ slot: k });
                      }}
                      className={cx(
                        "w-[72px] h-24 border-2 border-ink rounded-t-[36px] flex flex-col items-center justify-center gap-[2px] transition-transform",
                        isTaken ? "opacity-45 line-through bg-sand text-muted" : on ? "bg-ink text-cream" : `${base} hover:-translate-y-1`,
                      )}
                    >
                      <span className="font-display text-[26px] leading-none">{num(k)}</span>
                      <span className="text-[11px] font-semibold">{month}</span>
                      <span className="text-[11px] font-bold">{tag}</span>
                    </button>
                  );
                })}
              </div>
              {taken.length > 0 && <p className="m-0 text-sm text-muted">{tx("takenNote")}</p>}
            </div>
          )}

          {step === 4 && (
            <fieldset className="flex flex-col gap-[18px] border-0 p-0 m-0">
              <legend className="contents">
                <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s4h")}</h1>
              </legend>
              <div role="radiogroup" className="flex flex-col gap-[10px]">
                {PAYMENT_METHODS.map((id) => {
                  const [label, note] = payNames(id);
                  const on = id === pay;
                  return (
                    <label key={id} className={cx("flex items-center gap-[14px] px-[18px] py-4 border-2 border-ink cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink has-[:focus-visible]:outline-offset-2", sel(on))}>
                      <input
                        type="radio"
                        name="pay"
                        value={id}
                        checked={on}
                        onChange={() => {
                          setPay(id);
                          go({ pay: id });
                        }}
                        className="sr-only"
                      />
                      <span aria-hidden className="w-5 h-5 rounded-full border-2 border-current flex items-center justify-center shrink-0">
                        <span className={cx("w-[10px] h-[10px] rounded-full", on ? "bg-cream" : "bg-transparent")} />
                      </span>
                      <span className="flex-1 flex flex-col gap-[2px]">
                        <strong className="text-base">{label}</strong>
                        <span className="text-[13px]">{note}</span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </fieldset>
          )}

          {step === 5 && (
            <div className="flex flex-col gap-[18px]">
              <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s5h")}</h1>
              {!user ? (
                <div className="ruled flex flex-col gap-4 p-5 border-2 border-dashed border-teal">
                  <strong className="text-lg">{tl("inlineH")}</strong>
                  <span className="text-sm text-muted">{tl("inlineLead")}</span>
                  <LoginForm compact />
                </div>
              ) : (
                <>
                  <p className="m-0 leading-[1.9]">{t("s5p")}</p>
                  <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-[14px]">
                    <UploadBox kind="front" done={!!kyc?.front} idle={t("front")} doneTxt={t("frontDone")} onFile={onFile} />
                    <UploadBox kind="back" done={!!kyc?.back} idle={t("back2")} doneTxt={t("backDone")} onFile={onFile} />
                    <UploadBox kind="extra" done={!!kyc?.extra} idle={t("extra")} doneTxt={t("extraDone")} onFile={onFile} optional />
                  </div>
                  <p className="m-0 text-[13px] text-muted leading-[1.8]">{t("privacyNote")}</p>
                  {fileErr && (
                    <p role="alert" className="m-0 px-[14px] py-3 bg-alert border-2 border-terracotta text-sm">
                      {fileErr}
                    </p>
                  )}
                  {lockWarn && (
                    <div role="alert" className="m-0 px-[14px] py-3 bg-alert border-2 border-terracotta text-sm leading-[1.8] flex flex-wrap items-center gap-3 justify-between">
                      <span>
                        {kyc?.extra && (kyc?.score ?? 0) < FEES.earlyUnlockScore
                          ? t("lockScore", { min: num(FEES.earlyUnlockScore), score: num(kyc?.score ?? 0) })
                          : t("lockWarn")}
                      </span>
                      <button type="button" onClick={() => go({ step: 3 })} className={btn("outline", "sm")}>
                        {tx("pickAnother")}
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {step === 6 && (
            <div className="flex flex-col gap-4">
              <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s6h")}</h1>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(200px,100%),1fr))] gap-3">
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="j-gov" className="font-bold text-sm">{t("gov")}</label>
                  <input id="j-gov" autoComplete="address-level1" value={address.governorate} onChange={(e) => setAddress({ ...address, governorate: e.target.value })} onBlur={() => persistDraft()} className={field} />
                </div>
                <div className="flex flex-col gap-[6px]">
                  <label htmlFor="j-area" className="font-bold text-sm">{t("area")}</label>
                  <input id="j-area" autoComplete="address-level2" value={address.area} onChange={(e) => setAddress({ ...address, area: e.target.value })} onBlur={() => persistDraft()} className={field} />
                </div>
              </div>
              <div className="flex flex-col gap-[6px]">
                <label htmlFor="j-addr" className="font-bold text-sm">{t("addr")}</label>
                <input id="j-addr" autoComplete="street-address" placeholder={t("addrPh")} value={address.line} onChange={(e) => setAddress({ ...address, line: e.target.value })} onBlur={() => persistDraft()} className={field} />
              </div>
              <div tabIndex={0} className="px-[18px] py-4 border-2 border-ink bg-cream max-h-[150px] overflow-auto text-sm leading-[1.9]" aria-label={t("contractH")}>
                <strong>{t("contractH")}</strong>{" "}
                {t("contract", { inst: instFirstTxt, n: num(n), amount: money(amount * EGP, locale), slot: num(slot), rule })}
                <ul className="mt-2 mb-0 ps-5">
                  {schedule.installments.map((i) => (
                    <li key={i.monthIndex}>
                      {dayMonth(i.dueDate, locale)} — {money(i.amount, locale, i.amount % 100 ? 2 : 0)}
                    </li>
                  ))}
                </ul>
              </div>
              <label className="flex items-center gap-3 py-3 font-bold text-[15px] cursor-pointer min-h-11">
                <input
                  type="checkbox"
                  checked={agree}
                  onChange={(e) => {
                    setAgree(e.target.checked);
                    persistDraft(e.target.checked);
                  }}
                  className="peer sr-only"
                />
                <span aria-hidden className={cx("w-[26px] h-[26px] border-2 border-ink flex items-center justify-center text-cream shrink-0 peer-focus-visible:outline-3 peer-focus-visible:outline-ink peer-focus-visible:outline-offset-2", agree ? "bg-teal" : "bg-cream")}>
                  {agree ? "✓" : ""}
                </span>
                {t("agree")}
              </label>
            </div>
          )}

          {step === 7 && !done && (
            <div className="flex flex-col gap-4">
              <h1 ref={headingRef} tabIndex={-1} className={h1}>{t("s7h")}</h1>
              <p className="m-0 leading-[1.9]">{t("s7p")}</p>
              {user && (
                <div className="px-[18px] py-4 border-2 border-dashed border-teal flex flex-wrap gap-3 items-center justify-between">
                  <span className="text-sm">{t("refer", { amount: money(FEES.referralDiscount * EGP, locale) })}</span>
                  <span className="flex items-center gap-2">
                    <span dir="ltr" className="font-mono font-bold px-[10px] py-[6px] bg-cream border border-ink">
                      {user.referralLink}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard?.writeText("https://" + user.referralLink);
                        setCopied(true);
                      }}
                      className={btn("outline", "sm", "h-11")}
                    >
                      {copied ? t("copied") : t("copy")}
                    </button>
                  </span>
                </div>
              )}
              {result && !result.ok && (
                <p role="alert" className="m-0 px-[14px] py-3 bg-alert border-2 border-terracotta text-sm">
                  {errorText(result)}
                </p>
              )}
            </div>
          )}

          {done && result?.ok && (
            <div role="status" className="flex flex-col items-center gap-4 py-6 text-center">
              <span aria-hidden className="animate-stamp stamp w-[150px] h-[150px] rounded-full border-4 border-teal text-teal text-[34px]">
                {t("stamp")}
              </span>
              <h1 ref={headingRef} tabIndex={-1} className={cx(h1, "text-[clamp(34px,6vw,46px)]")}>{t("doneH")}</h1>
              <p className="m-0 leading-[1.9]">{t("doneP", { date: dayMonth(new Date(result.firstDue), locale) })}</p>
              <div className="flex flex-wrap gap-3 justify-center">
                <Link href="/app" className={btn("teal", "lg", "h-[54px]")}>
                  {t("goApp")}
                </Link>
                <a href={`/api/contract/${result.membershipId}?locale=${locale}`} className={btn("outline", "lg", "h-[54px]")} download>
                  {t("pdf")}
                </a>
              </div>
            </div>
          )}

          {!done && (
            <div className="mt-auto flex justify-between items-center gap-3 pt-4 border-t-2 border-dashed border-line">
              {step > 1 && (
                <button type="button" onClick={() => go({ step: step - 1 })} className={btn("outline", "md", "h-[52px] px-6 text-base")}>
                  {c("back")}
                </button>
              )}
              <span className="flex-1" />
              <button
                type="button"
                onClick={next}
                aria-disabled={!canNext || confirming}
                className={cx(
                  "h-[52px] px-8 rounded-full border-2 border-ink font-bold text-base transition-colors",
                  canNext ? "bg-terracotta text-cream hover:bg-terracotta-dark" : "bg-disabled text-muted",
                )}
              >
                {step === 7 ? (confirming ? t("confirming") : t("confirm")) : c("next")}
              </button>
            </div>
          )}
        </section>

        <aside
          aria-label={t("asideLabel")}
          className="on-dark flex-[1_1_280px] min-w-0 p-6 bg-teal text-cream border-2 border-ink rounded-t-[140px] flex flex-col gap-3 text-center"
        >
          <span className="mt-12 text-sm">{t("willGet")}</span>
          <span className="font-display text-[52px] leading-none text-mustard">{money(amount * EGP, locale)}</span>
          <span className="text-sm">{t("in", { month: payMonth })}</span>
          <dl className="border-t border-dashed border-cream pt-3 flex flex-col gap-[10px] text-sm text-start m-0">
            <Row k={t("duration")} v={c("months", { n: num(n) })} />
            <Row k={t("yourSlot")} v={num(slot)} />
            <Row k={feeLabel} v={feeTxt} />
            <Row k={instLabel} v={instFirstTxt} />
            {s.kind === "early" && slot < n && <Row k={c("months", { n: `${num(slot + 1)}–${num(n)}` })} v={money(s.restInstallment, locale)} />}
            <Row k={t("payLabel")} v={payNames(pay)[0]} />
          </dl>
          {referralCode && (
            <span className="text-xs font-bold text-mustard border border-dashed border-mustard px-2 py-1">
              {tx("refApplied", { amount: money(FEES.referralDiscount * EGP, locale) })}
            </span>
          )}
          <span className="text-xs text-teal-text mt-1">{c("demoNote")}</span>
          {user && <span className="text-xs text-teal-text">{tx("loggedAs", { name: user.name })} · {tx("scoreNow", { score: num(kyc?.score ?? 70) })}</span>}
          <span className="sr-only">{formatEGP(s.totalPaid, locale)}</span>
        </aside>
      </main>
    </>
  );
}

function Win({ num, color }: { num: string; color: string }) {
  return (
    <span className={cx("w-[30px] h-9 border-2 border-ink rounded-t-[15px] text-cream font-display text-base flex items-center justify-center shrink-0", color)}>
      {num}
    </span>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt>{k}</dt>
      <dd className="m-0 font-bold">{v}</dd>
    </div>
  );
}

function UploadBox({
  kind,
  done,
  idle,
  doneTxt,
  optional,
  onFile,
}: {
  kind: "front" | "back" | "extra";
  done: boolean;
  idle: string;
  doneTxt: string;
  optional?: boolean;
  onFile: (kind: "front" | "back" | "extra", f: File | undefined, input: HTMLInputElement) => void;
}) {
  const id = `up-${kind}`;
  return (
    <label
      htmlFor={id}
      className={cx(
        "h-40 border-2 border-dashed flex flex-col items-center justify-center gap-2 font-bold text-center px-3 cursor-pointer transition-colors has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-ink has-[:focus-visible]:outline-offset-2",
        optional ? "border-muted text-[15px]" : "border-ink text-base",
        done ? "bg-mint-light" : "bg-cream hover:bg-sand",
      )}
    >
      <span aria-hidden className="font-display text-[30px]">
        {done ? "✓" : "+"}
      </span>
      {done ? doneTxt : idle}
      <input
        id={id}
        type="file"
        accept={UPLOAD_TYPES.join(",")}
        className="sr-only"
        data-testid={id}
        onChange={(e) => onFile(kind, e.target.files?.[0], e.currentTarget)}
      />
    </label>
  );
}
