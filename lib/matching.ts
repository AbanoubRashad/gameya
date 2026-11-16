import { Prisma, type PaymentMethod, type PrismaClient } from "@prisma/client";
import { buildSchedule, discountInstallment, monthDate } from "@/lib/fees";
import { FEES } from "@/config/fees";

export class JoinError extends Error {
  constructor(public code: "slot_taken" | "kyc_missing" | "slot_locked" | "amount_over_limit" | "invalid") {
    super(code);
  }
}

const IMAGES = ["calendar", "basket", "balcony", "jar", "school", "envelopes", "stairs"];
type Tx = Prisma.TransactionClient;

export interface JoinInput {
  userId: string;
  amountEgp: number;
  n: number;
  slot: number;
  pay: PaymentMethod;
  referralCode?: string | null;
  now?: Date;
}

/** Recompute every member's due dates and payout date from a new start month. */
export async function redateCircle(tx: Tx, circleId: string, startDate: Date) {
  const circle = await tx.circle.update({ where: { id: circleId }, data: { startDate } });
  const ms = await tx.membership.findMany({ where: { circleId }, include: { slot: true, payout: true } });
  for (const m of ms) {
    const s = buildSchedule({ amount: circle.payoutAmount, n: circle.months, slot: m.slot.position, startDate });
    for (const i of s.installments) {
      await tx.installment.updateMany({ where: { membershipId: m.id, monthIndex: i.monthIndex }, data: { dueDate: i.dueDate } });
    }
    if (m.payout) await tx.payout.update({ where: { id: m.payout.id }, data: { scheduledFor: s.payoutDate } });
  }
}

/**
 * Matching on confirm (one serializable transaction):
 * the oldest FORMING circle with the same amount and duration where the slot is free,
 * else a new circle with all slots. Creates the membership, installments and payout from `buildSchedule`.
 * When the last slot fills, the circle becomes ACTIVE and starts on the 1st of next month.
 */
export async function joinCircle(db: PrismaClient, input: JoinInput) {
  const now = input.now ?? new Date();
  const amount = input.amountEgp * 100;
  const { n, slot, userId } = input;
  if (!(FEES.amounts as readonly number[]).includes(input.amountEgp) || !(FEES.durations as readonly number[]).includes(n) || slot < 1 || slot > n) {
    throw new JoinError("invalid");
  }

  return db.$transaction(
    async (tx) => {
      let circle = await tx.circle.findFirst({
        where: {
          status: "FORMING",
          payoutAmount: amount,
          months: n,
          slots: { some: { position: slot, memberId: null } },
          memberships: { none: { userId } },
        },
        orderBy: { createdAt: "asc" },
      });

      if (!circle) {
        const count = await tx.circle.count();
        const startDate = monthDate(now, 1);
        circle = await tx.circle.create({
          data: {
            name: `جمعية ${new Intl.NumberFormat("ar-EG").format(input.amountEgp / 1000)} ألف`,
            image: IMAGES[count % IMAGES.length],
            payoutAmount: amount,
            months: n,
            startDate,
            status: "FORMING",
          },
        });
        for (let p = 1; p <= n; p++) {
          const s = buildSchedule({ amount, n, slot: p, startDate });
          await tx.slot.create({ data: { circleId: circle.id, position: p, feePct: s.feePct } });
        }
      }

      const slotRow = await tx.slot.findUniqueOrThrow({ where: { circleId_position: { circleId: circle.id, position: slot } } });
      if (slotRow.memberId) throw new JoinError("slot_taken");

      const membership = await tx.membership.create({
        data: {
          circleId: circle.id,
          userId,
          slotId: slotRow.id,
          contractSignedAt: now,
          paymentMethod: input.pay,
          referralCode: input.referralCode || null,
        },
      });
      const claimed = await tx.slot.updateMany({ where: { id: slotRow.id, memberId: null }, data: { memberId: membership.id } });
      if (claimed.count !== 1) throw new JoinError("slot_taken");

      const sched = buildSchedule({ amount, n, slot, startDate: circle.startDate });
      await tx.installment.createMany({
        data: sched.installments.map((i) => ({
          membershipId: membership.id,
          monthIndex: i.monthIndex,
          dueDate: i.dueDate,
          amount: i.amount,
          feeAmount: i.feeAmount,
        })),
      });
      await tx.payout.create({ data: { membershipId: membership.id, amount, scheduledFor: sched.payoutDate } });

      // Referral: the new member and the friend who invited them each get a flat discount
      // on one installment (the new member's first, the inviter's next unpaid one).
      if (input.referralCode) {
        const ref = await tx.referral.findUnique({ where: { code: input.referralCode.toUpperCase() } });
        const alreadyReferred = await tx.referral.findFirst({ where: { usedById: userId } });
        if (ref && ref.ownerId !== userId && !ref.usedById && !alreadyReferred) {
          const discount = FEES.referralDiscount * 100;
          const first = await tx.installment.findFirstOrThrow({ where: { membershipId: membership.id, monthIndex: 1 } });
          const mine = discountInstallment(first.amount, first.feeAmount, discount);
          await tx.installment.update({ where: { id: first.id }, data: { amount: mine.amount } });

          const theirs = await tx.installment.findFirst({
            where: { status: "DUE", membership: { userId: ref.ownerId } },
            orderBy: [{ dueDate: "asc" }, { amount: "desc" }],
            include: { membership: { include: { circle: { select: { name: true } } } } },
          });
          if (theirs) {
            const reward = discountInstallment(theirs.amount, theirs.feeAmount, discount);
            await tx.installment.update({ where: { id: theirs.id }, data: { amount: reward.amount } });
            await tx.notification.create({
              data: {
                userId: ref.ownerId,
                kind: "REFERRAL",
                title: "صاحبك دخل بدعوتك",
                body: `خصم على قسطك الجاي في ${theirs.membership.circle.name}`,
                data: { circle: theirs.membership.circle.name, amount: reward.applied },
                dedupeKey: `referral:${ref.code}`,
              },
            });
          }
          await tx.referral.update({ where: { code: ref.code }, data: { usedById: userId, discountApplied: mine.applied } });
          await tx.auditLog.create({
            data: { actorId: userId, action: "referral.applied", entity: "Referral", entityId: ref.code, meta: { discount: mine.applied, ownerId: ref.ownerId } },
          });
        }
      }

      const filled = await tx.slot.count({ where: { circleId: circle.id, memberId: { not: null } } });
      let status = circle.status;
      if (filled === n) {
        status = "ACTIVE";
        const start = monthDate(now, 1);
        await tx.circle.update({ where: { id: circle.id }, data: { status } });
        if (start.getTime() !== circle.startDate.getTime()) await redateCircle(tx, circle.id, start);
      }

      await tx.notification.create({
        data: {
          userId,
          kind: "JOINED",
          title: "دخلت الجمعية",
          body: `${circle.name} · الدور ${slot}`,
          data: { circle: circle.name, slot },
          dedupeKey: `joined:${membership.id}`,
        },
      });
      await tx.auditLog.create({
        data: { actorId: userId, action: "membership.created", entity: "Membership", entityId: membership.id, meta: { circleId: circle.id, slot, amount, n } },
      });

      const firstDue = await tx.installment.findFirstOrThrow({ where: { membershipId: membership.id, monthIndex: 1 } });
      return { membershipId: membership.id, circleId: circle.id, status, firstDue: firstDue.dueDate, schedule: sched };
    },
    { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 20_000 },
  );
}

/** Slots already taken in the circle a new member would be matched into (for the wizard's slot picker). */
export async function takenSlots(db: PrismaClient, amountEgp: number, n: number, userId?: string) {
  const circle = await db.circle.findFirst({
    where: { status: "FORMING", payoutAmount: amountEgp * 100, months: n, ...(userId ? { memberships: { none: { userId } } } : {}) },
    orderBy: { createdAt: "asc" },
    include: { slots: { where: { memberId: { not: null } }, select: { position: true } } },
  });
  return circle?.slots.map((s) => s.position) ?? [];
}

/** A FORMING circle that reached its start date without filling up moves one month later. */
export async function rollFormingCircles(db: PrismaClient, now: Date) {
  const due = await db.circle.findMany({ where: { status: "FORMING", startDate: { lte: now } } });
  for (const c of due) {
    await db.$transaction((tx) => redateCircle(tx, c.id, monthDate(now, 1)));
  }
  return due.length;
}
