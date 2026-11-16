import type { Metadata } from "next";
import Image from "next/image";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { Link } from "@/i18n/navigation";
import { IMAGES, type ImageKey } from "@/components/ArchImage";
import { PayButton, RemindLater } from "@/components/PayButton";
import { Stamp } from "@/components/Stamp";
import { btn } from "@/lib/cx";
import { dayMonth, firstName, formatEGP, formatNumber, formatPct, money, monthName, weekdayDayMonth, type Locale } from "@/lib/format";
import { getDashboard, type Dashboard } from "@/lib/queries";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("app"), robots: { index: false } };
}

const b = (chunks: React.ReactNode) => <strong>{chunks}</strong>;

export default async function DashboardPage({ params }: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = (await currentUser())!;
  const now = new Date();
  const d = await getDashboard(session.id, now);
  const t = await getTranslations("app");
  const num = (x: number) => formatNumber(x, locale);
  const cairoHour = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hour12: false, timeZone: "Africa/Cairo" }).format(now));

  let dueText: string;
  if (!d.next) dueText = t("noneDue");
  else if (d.next.days <= 7) dueText = t("dueThisWeek");
  else dueText = t("dueLater", { date: dayMonth(d.next.dueDate, locale) });

  return (
    <>
      <section className="flex flex-wrap gap-7 items-stretch">
        <div className="flex-[1_1_420px] min-w-0 flex flex-col justify-center gap-[10px]">
          <span className="text-[15px] text-muted">{weekdayDayMonth(now, locale)}</span>
          <h1 className="m-0 font-display text-[clamp(44px,8vw,64px)] leading-[1.2]">
            {cairoHour < 12 ? t("greetingMorning") : t("greetingEvening")}
            <br />
            {t("hi", { name: firstName(d.user.name) })}
          </h1>
          <p className="m-0 text-[17px] leading-[1.9]">{t.rich("summary", { count: d.activeCount, d: num(d.activeCount), dueText, b })}</p>
        </div>

        <Receipt d={d} locale={locale} />
      </section>

      {d.circles.length === 0 ? (
        <section className="p-8 sm:p-12 bg-paper border-2 border-dashed border-ink rounded-t-[200px] text-center flex flex-col items-center gap-4">
          <h2 className="m-0 font-display text-4xl">{t("emptyH")}</h2>
          <p className="m-0 max-w-[520px] leading-[1.9]">{t("emptyP")}</p>
          <Link href="/join" className={btn("terracotta", "lg")}>
            {t("emptyCta")}
          </Link>
        </section>
      ) : (
        <section aria-labelledby="g-title" className="flex flex-col gap-5">
          <div className="flex flex-wrap justify-between items-baseline gap-2 border-b-2 border-ink pb-[10px]">
            <h2 id="g-title" className="m-0 font-display text-[clamp(32px,5vw,40px)]">
              {t("windowsH")}
            </h2>
            <Link href="/join" className="font-bold text-[15px] min-h-11 inline-flex items-center">
              {t("newCircle")}
            </Link>
          </div>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(300px,100%),1fr))] gap-6 list-none m-0 p-0">
            {d.circles.map((c) => {
              const strip = Array.from({ length: c.months }, (_, k) => {
                const r = k + 1;
                if (r === c.slot) return "#A63F1F";
                if (c.round && r < c.round) return "#1F5B5B";
                if (r === c.round) return "#E3A72F";
                return "#EBD9B8";
              });
              const inst = formatEGP(Math.floor(c.payoutAmount / c.months), locale);
              let caption: React.ReactNode;
              if (c.status === "FORMING")
                caption = (
                  <>
                    {t("forming", { filled: num(c.members), n: num(c.months) })} ·{" "}
                    <span className="text-terracotta font-bold">
                      {t("yourTurn", { slot: num(c.slot), month: c.payoutDate ? monthName(c.payoutDate, locale) : "" })}
                    </span>
                  </>
                );
              else if (c.payoutStatus === "SENT" && c.slot === c.round)
                caption = <span className="text-terracotta font-bold">{t("paidThisMonth")}</span>;
              else if (c.payoutStatus === "SENT")
                caption = <span className="text-teal font-bold">{t("paidIn", { slot: num(c.slot) })}</span>;
              else
                caption = (
                  <span className="text-terracotta font-bold">
                    {t("yourTurn", { slot: num(c.slot), month: c.payoutDate ? monthName(c.payoutDate, locale) : "" })}
                  </span>
                );
              const bg = { calendar: "#1F5B5B", basket: "#A63F1F", balcony: "#E3A72F" }[c.image] ?? "#1F5B5B";
              return (
                <li key={c.membershipId}>
                  <Link
                    href={`/app/circles/${c.circleId}`}
                    className="group h-full no-underline text-ink hover:text-ink flex flex-col border-2 border-ink rounded-t-[160px] bg-paper overflow-hidden transition-[transform,box-shadow] hover:-translate-y-1 hover:shadow-[8px_8px_0_#2A1E17]"
                  >
                    <div className="relative h-[170px] border-b-2 border-ink overflow-hidden" style={{ background: bg }}>
                      <Image
                        src={IMAGES[(c.image in IMAGES ? c.image : "balcony") as ImageKey].src}
                        alt=""
                        fill
                        sizes="(max-width: 768px) 92vw, 400px"
                        className="object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-x-0 bottom-0 pt-[30px] pb-[14px] bg-gradient-to-t from-ink/85 to-ink/0 text-center">
                        <span className="font-display text-[34px] text-cream">{c.name}</span>
                      </div>
                    </div>
                    <div className="px-[22px] py-5 flex flex-col gap-3">
                      <div className="flex justify-between gap-2 text-sm">
                        <span>
                          {c.kind === "late"
                            ? t("membersDisc", { n: num(c.months), inst, pct: formatPct(c.feePct, locale, false) })
                            : t("members", { n: num(c.months), inst })}
                        </span>
                        <strong>{t("payout", { amount: formatEGP(c.payoutAmount, locale) })}</strong>
                      </div>
                      <div className="flex gap-1" role="img" aria-label={t("roundOf", { round: num(c.round), n: num(c.months) })}>
                        {strip.map((color, k) => (
                          <span key={k} className="flex-1 h-[10px]" style={{ background: color }} />
                        ))}
                      </div>
                      <span className="text-sm text-muted">
                        {c.status === "ACTIVE" && <>{t("roundOf", { round: num(c.round), n: num(c.months) })} · </>}
                        {caption}
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="flex flex-wrap gap-7">
        <div className="flex-[1_1_520px] min-w-0 flex flex-col gap-[14px]">
          <h2 className="m-0 font-display text-[34px] border-b-2 border-ink pb-2">{t("feedH")}</h2>
          {d.feed.length === 0 ? (
            <p className="m-0 text-muted leading-[1.9]">{t("feedEmpty")}</p>
          ) : (
            <Feed feed={d.feed} locale={locale} />
          )}
        </div>
        <div className="on-dark flex-[1_1_320px] min-w-0 p-6 bg-teal text-cream border-2 border-ink flex flex-col gap-[10px] self-start">
          <span className="text-sm">{t("scoreLabel")}</span>
          <span className="font-display text-[72px] leading-none text-mustard">{formatPct(d.credit.score, locale, false)}</span>
          <span className="text-sm leading-[1.8]">{t("scoreText", { onTime: num(d.credit.onTimeCount), late: d.credit.lateCount, d: num(d.credit.lateCount) })}</span>
        </div>
      </section>
    </>
  );
}

async function Receipt({ d, locale }: { d: Dashboard; locale: Locale }) {
  const t = await getTranslations("app");
  const tx = await getTranslations("appX");
  const pay = await getTranslations("payNames");
  const num = (x: number) => formatNumber(x, locale);
  const n = d.next;

  if (!n) {
    return (
      <div className="relative flex-[1_1_520px] min-w-0 px-6 py-7 sm:px-8 bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] flex flex-col gap-3 justify-center">
        <span className="font-display text-[28px]">{tx("allPaidH")}</span>
        <p className="m-0 leading-[1.9] max-w-[360px]">{tx("allPaidP")}</p>
        <Stamp round color="#1F5B5B" tilt={-14} className="absolute end-6 top-6 text-xl opacity-85">
          {t("paidStamp")}
        </Stamp>
      </div>
    );
  }

  const late = n.status !== "DUE" || n.days < 0;
  const fee =
    n.kind === "early"
      ? t("feeEarly", { pct: formatPct(n.feePct, locale) })
      : n.kind === "late"
        ? t("feeLate", { pct: formatPct(n.feePct, locale, false) })
        : t("feeMiddle");
  const rel = late ? t("overdueDays", { n: Math.max(1, -n.days), d: num(Math.max(1, -n.days)) }) : t("inDays", { n: n.days, d: num(n.days) });

  return (
    <div className="relative flex-[1_1_520px] min-w-0 px-5 py-7 sm:px-8 bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] flex flex-col gap-[14px]">
      <div className="flex flex-wrap justify-between items-baseline gap-2 border-b-2 border-dashed border-ink pb-3">
        <span className="font-display text-[28px]">{t("receiptH")}</span>
        <span className="text-[13px] text-muted">{t("receiptRound", { circle: n.circleName, round: num(n.monthIndex) })}</span>
      </div>
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] text-muted">{t("amount")}</span>
          <span className="font-display text-[52px] leading-none text-terracotta">{money(n.amount, locale)}</span>
        </div>
        <div className="flex flex-col gap-[6px] text-[15px] sm:pe-28">
          <span>{t.rich("dueOn", { date: dayMonth(n.dueDate, locale), rel, b })}</span>
          <span>{t.rich("slotFee", { fee, b })}</span>
          <span>{t.rich("chargedFrom", { method: pay(n.paymentMethod), b })}</span>
        </div>
      </div>
      <div className="flex flex-wrap gap-[10px] mt-[6px]">
        <PayButton installmentId={n.installmentId} label={t("payNow")} />
        <RemindLater label={t("remindLater")} done={t("reminded")} />
      </div>
      <Stamp
        round
        color={late ? "#C4532F" : "#A63F1F"}
        tilt={-14}
        className="absolute end-6 top-[70px] text-xl opacity-85 hidden sm:inline-flex"
      >
        {late ? t("stampLate") : n.days === 0 ? t("stampToday") : t.rich("stampAfter", { n: num(n.days), br: () => <br /> })}
      </Stamp>
    </div>
  );
}

async function Feed({ feed, locale }: { feed: Dashboard["feed"]; locale: Locale }) {
  const t = await getTranslations("feed");
  const a = await getTranslations("app");
  const now = Date.now();
  const ago = (d: Date) => {
    const m = Math.round((now - d.getTime()) / 60000);
    if (m < 2) return a("ago.now");
    if (m < 60) return a("ago.min", { n: formatNumber(m, locale) });
    const h = Math.round(m / 60);
    if (h === 1) return a("ago.hour");
    if (h < 24) return a("ago.hours", { n: formatNumber(h, locale) });
    const days = Math.round(h / 24);
    return days === 1 ? a("ago.day") : a("ago.days", { n: formatNumber(days, locale) });
  };
  const colors: Record<string, string> = {
    AUTO_PAID: "bg-teal text-cream",
    PAID: "bg-teal text-cream",
    RECOVERED: "bg-teal text-cream",
    REMINDER: "bg-mustard text-ink",
    PAYOUT: "bg-terracotta text-cream",
    JOINED: "bg-ink text-cream",
    REFERRAL: "bg-mustard text-ink",
  };
  return (
    <ul className="list-none m-0 p-0">
      {feed.map((f, i) => {
        const data = (f.data ?? {}) as Record<string, string | number>;
        const circle = String(data.circle ?? "");
        const amount = typeof data.amount === "number" ? money(data.amount, locale) : "";
        const kind = f.kind === "PAYOUT" && data.method === "CARD" ? "PAYOUT_CARD" : f.kind;
        const due = data.due ? new Date(String(data.due)) : null;
        const relDays = due ? Math.round((due.getTime() - now) / 86_400_000) : 0;
        const values = {
          circle,
          amount,
          slot: formatNumber(Number(data.slot ?? 0), locale),
          month: data.month ? monthName(new Date(String(data.month)), locale) : "",
          rel: due ? a("inDays", { n: Math.max(0, relDays), d: formatNumber(Math.max(0, relDays), locale) }) : "",
          b,
        };
        const known = t.has(kind);
        const badge =
          f.kind === "PAYOUT" ? circle.replace(/^جمعية\s+/, "").charAt(0) || "ق" : t.has(`badge.${f.kind}`) ? t(`badge.${f.kind}`) : "•";
        return (
          <li key={f.id} className={`flex gap-[14px] items-center py-[10px] ${i < feed.length - 1 ? "border-b border-dashed border-line" : ""}`}>
            <span aria-hidden className={`w-10 h-10 shrink-0 rounded-full flex items-center justify-center font-bold ${colors[f.kind] ?? "bg-brick text-cream"}`}>
              {badge}
            </span>
            <span className="flex-1 text-[15px]">
              {known ? (
                t.rich(kind, values)
              ) : (
                <>
                  <strong>{f.title}</strong> {f.body}
                </>
              )}
            </span>
            {f.kind === "PAYOUT" && data.method === "CARD" ? (
              <Link href="/app/card" className="text-sm font-bold min-h-11 inline-flex items-center">
                {a("seeCard")}
              </Link>
            ) : (
              <span className="text-[13px] text-muted whitespace-nowrap">{ago(f.createdAt)}</span>
            )}
          </li>
        );
      })}
    </ul>
  );
}
