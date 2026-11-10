/* eslint-disable no-console */
/**
 * Seed data that matches Home.dc.html / Circle.dc.html.
 * Dates are relative to "now" so the demo always looks current:
 *  - جمعية الشغل   20,000 / 10 months, round 4 is the current month, Abanoub in slot 7, Karim & Hany late
 *  - جمعية العيلة   6,000 / 6 months, Abanoub in a discount slot (5) paid out this month
 *  - جمعية الجيران  6,000 / 12 months, already paid out to Abanoub (slot 2)
 */
import { PrismaClient, type InstallmentStatus, type PaymentMethod } from "@prisma/client";
import { buildSchedule, monthDate } from "../lib/fees";
import { FEES } from "../config/fees";
import { joinCircle } from "../lib/matching";

const db = new PrismaClient();
const EGP = 100;

const USERS = [
  ["abanoub", "أبانوب رشدي", "+201000000001"],
  ["maryam", "مريم عادل", "+201000000002"],
  ["mahmoud", "محمود سمير", "+201000000003"],
  ["karim", "كريم حسن", "+201000000004"],
  ["sara", "سارة مجدي", "+201000000005"],
  ["hany", "هاني فوزي", "+201000000006"],
  ["nadine", "نادين سامي", "+201000000007"],
  ["amr", "عمرو خالد", "+201000000008"],
  ["yasmin", "ياسمين علي", "+201000000009"],
  ["mina", "مينا جرجس", "+201000000010"],
  ["sherif", "شريف نبيل", "+201000000011"],
  ["dina", "دينا عصام", "+201000000012"],
] as const;
type Key = (typeof USERS)[number][0];

const SCORES: Partial<Record<Key, number>> = { abanoub: 100, maryam: 98, karim: 72, hany: 74, sara: 88 };

const JOBS = [
  ["Frontend Engineer (React / Next.js)", "هندسة", "القاهرة · هجين"],
  ["Backend Engineer (Node.js / PostgreSQL)", "هندسة", "القاهرة · هجين"],
  ["أخصائي تقييم مخاطر", "مخاطر", "القاهرة"],
  ["خدمة عملاء (واتساب وتليفون)", "دعم", "الجيزة"],
];

function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * 86_400_000);
}

async function main() {
  console.log("Resetting demo data…");
  await db.$transaction([
    db.auditLog.deleteMany(),
    db.reserveEntry.deleteMany(),
    db.payout.deleteMany(),
    db.installment.deleteMany(),
    db.membership.deleteMany(),
    db.slot.deleteMany(),
    db.circle.deleteMany(),
    db.notification.deleteMany(),
    db.cardTxn.deleteMany(),
    db.referral.deleteMany(),
    db.joinDraft.deleteMany(),
    db.otpCode.deleteMany(),
    db.address.deleteMany(),
    db.kycStatus.deleteMany(),
    db.creditProfile.deleteMany(),
    db.user.deleteMany(),
    db.job.deleteMany(),
  ]);

  const now = new Date();
  const thisMonth = monthDate(now, 0);
  const ids = {} as Record<Key, string>;

  for (const [key, name, phone] of USERS) {
    const score = SCORES[key] ?? 90;
    const u = await db.user.create({
      data: {
        name,
        phone,
        role: key === "abanoub" ? "ADMIN" : "USER",
        address: { create: { governorate: "الجيزة", area: "٦ أكتوبر", line: "الحي السابع، عمارة ١٢، الدور الرابع" } },
        kyc: { create: { frontUploaded: true, backUploaded: true, extraDocUploaded: score >= 90, verifiedAt: now } },
        credit: {
          create: {
            score,
            maxPayout: score >= 95 ? 20_000_000 : 5_000_000,
            earlySlotsUnlocked: score >= FEES.earlyUnlockScore && score >= 90,
            onTimeCount: key === "abanoub" ? 19 : 8,
            lateCount: score < 80 ? 1 : 0,
          },
        },
      },
    });
    ids[key] = u.id;
    await db.referral.create({ data: { code: key.toUpperCase(), ownerId: u.id } });
  }

  for (const [i, [title, team, location]] of JOBS.entries()) {
    await db.job.create({ data: { title, team, location, order: i } });
  }

  /**
   * Create a circle with every slot filled.
   * `statusFor(slot, month)` decides each installment's state; months before `currentRound` default to PAID.
   */
  async function makeCircle(opts: {
    name: string;
    image: string;
    amountEgp: number;
    n: number;
    currentRound: number;
    members: Key[];
    methods?: Partial<Record<Key, PaymentMethod>>;
    statusFor?: (slot: number, month: number, key: Key) => { status: InstallmentStatus; paidDay?: number } | undefined;
    payoutSentThrough: number;
  }) {
    const start = monthDate(thisMonth, -(opts.currentRound - 1));
    const circle = await db.circle.create({
      data: { name: opts.name, image: opts.image, payoutAmount: opts.amountEgp * EGP, months: opts.n, startDate: start, status: "ACTIVE" },
    });
    let reserve = 0;
    for (let slot = 1; slot <= opts.n; slot++) {
      const key = opts.members[slot - 1];
      const sched = buildSchedule({ amount: opts.amountEgp * EGP, n: opts.n, slot, startDate: start });
      const s = await db.slot.create({ data: { circleId: circle.id, position: slot, feePct: sched.feePct } });
      const m = await db.membership.create({
        data: {
          circleId: circle.id,
          userId: ids[key],
          slotId: s.id,
          contractSignedAt: addDays(start, -10),
          paymentMethod: opts.methods?.[key] ?? "INSTAPAY",
          referralCode: null,
        },
      });
      await db.slot.update({ where: { id: s.id }, data: { memberId: m.id } });

      for (const ins of sched.installments) {
        const custom = opts.statusFor?.(slot, ins.monthIndex, key);
        const status: InstallmentStatus = custom?.status ?? (ins.monthIndex < opts.currentRound ? "PAID" : "DUE");
        // A transfer "under review" is always yesterday's, so the demo shows the بيتراجع stamp on any day.
        const paidAt =
          status === "PROCESSING" ? addDays(now, -1) : status === "PAID" ? addDays(ins.dueDate, (custom?.paidDay ?? 1) - 1) : null;
        const row = await db.installment.create({
          data: { membershipId: m.id, monthIndex: ins.monthIndex, dueDate: ins.dueDate, amount: ins.amount, feeAmount: ins.feeAmount, status, paidAt },
        });
        if (status === "PAID" && ins.feeAmount > 0) {
          await db.reserveEntry.create({ data: { circleId: circle.id, installmentId: row.id, amount: ins.feeAmount, reason: "FEE_INCOME", at: paidAt! } });
          reserve += ins.feeAmount;
        }
      }
      const sent = slot <= opts.payoutSentThrough;
      await db.payout.create({
        data: {
          membershipId: m.id,
          amount: opts.amountEgp * EGP,
          scheduledFor: sched.payoutDate,
          status: sent ? "SENT" : "SCHEDULED",
          sentAt: sent ? (slot === opts.currentRound ? addDays(now, -0.05) : sched.payoutDate) : null,
        },
      });
    }
    console.log(`  ${opts.name}: reserve ${reserve / EGP} EGP`);
    return { circle, start };
  }

  console.log("Creating circles…");
  const shoghl = await makeCircle({
    name: "جمعية الشغل",
    image: "calendar",
    amountEgp: 20000,
    n: 10,
    currentRound: 4,
    members: ["yasmin", "amr", "maryam", "mahmoud", "mina", "sara", "abanoub", "nadine", "karim", "hany"],
    methods: { abanoub: "CARD", maryam: "CARD", mahmoud: "WALLET", sara: "INSTAPAY", karim: "FAWRY", hany: "BANK_CARD" },
    payoutSentThrough: 3,
    statusFor: (_slot, month, key) => {
      if (month !== 4) return undefined;
      if (key === "sara") return { status: "PROCESSING", paidDay: 8 };
      if (key === "karim" || key === "hany") return { status: "LATE" };
      if (key === "maryam") return { status: "PAID", paidDay: 1 };
      if (key === "abanoub") return { status: "PAID", paidDay: 3 };
      return { status: "PAID", paidDay: 1 };
    },
  });

  await makeCircle({
    name: "جمعية العيلة",
    image: "basket",
    amountEgp: 6000,
    n: 6,
    currentRound: 5,
    members: ["maryam", "mahmoud", "sara", "nadine", "abanoub", "yasmin"],
    methods: { abanoub: "CARD" },
    payoutSentThrough: 5,
    statusFor: (_s, month) => (month === 5 ? { status: "PAID", paidDay: 1 } : undefined),
  });

  await makeCircle({
    name: "جمعية الجيران",
    image: "balcony",
    amountEgp: 6000,
    n: 12,
    currentRound: 9,
    members: ["mina", "abanoub", "amr", "yasmin", "maryam", "sherif", "dina", "nadine", "sara", "mahmoud", "karim", "hany"],
    methods: { abanoub: "CARD" },
    payoutSentThrough: 8,
    statusFor: (_s, month) => (month === 9 ? { status: "PAID", paidDay: 1 } : undefined),
  });

  // Seed reserve capital so the demo reserve can cover the two late members from day one.
  await db.reserveEntry.create({ data: { circleId: shoghl.circle.id, amount: 1_000_000, reason: "FEE_INCOME" } });

  // A circle still forming (20,000 / 10): the wizard shows these slots as taken.
  for (const [key, slot, pay] of [["sherif", 4, "INSTAPAY"], ["karim", 6, "FAWRY"], ["dina", 9, "WALLET"]] as const) {
    await joinCircle(db, { userId: ids[key], amountEgp: 20000, n: 10, slot, pay });
  }

  console.log("Feed + card…");
  const a = ids.abanoub;
  const monthIdx = now.getUTCMonth();
  await db.notification.createMany({
    data: [
      {
        userId: a,
        kind: "PAYOUT",
        title: "قبضك نزل!",
        body: "٦٬٠٠٠ ج من جمعية العيلة على كارت جمعية",
        data: { circle: "جمعية العيلة", amount: 600000, method: "CARD", badge: "ع" },
        dedupeKey: `seed:payout:${monthIdx}`,
        createdAt: addDays(now, -2),
      },
      {
        userId: a,
        kind: "REMINDER",
        title: "تذكير",
        body: "قسط جمعية الشغل قرّب",
        data: { circle: "جمعية الشغل", due: monthDate(thisMonth, 1).toISOString() },
        dedupeKey: `seed:remind:${monthIdx}`,
        createdAt: addDays(now, -0.3),
      },
      {
        userId: a,
        kind: "AUTO_PAID",
        title: "القسط اتدفع",
        body: "اتدفع أوتوماتيك من كارت جمعية · ٢٬٠٠٠ ج",
        data: { circle: "جمعية الشغل", amount: 200000, month: thisMonth.toISOString() },
        dedupeKey: `seed:autopaid:${monthIdx}`,
        createdAt: addDays(now, -0.04),
      },
    ],
  });

  await db.cardTxn.createMany({
    data: [
      { userId: a, kind: "PAYOUT_IN", amount: 600000, label: "جمعية الجيران", at: monthDate(thisMonth, -7, FEES.payoutDay) },
      { userId: a, kind: "PURCHASE", amount: -185000, label: "سوبر ماركت", at: addDays(now, -40) },
      { userId: a, kind: "INSTALLMENT_OUT", amount: -200000, label: "جمعية الشغل", at: addDays(thisMonth, 2) },
      { userId: a, kind: "PAYOUT_IN", amount: 600000, label: "جمعية العيلة", at: addDays(now, -2) },
      { userId: a, kind: "PURCHASE", amount: -42000, label: "صيدلية", at: addDays(now, -1) },
    ],
  });

  console.log("Done. Demo login: +201000000001 (OTP is shown on screen in dev).");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
