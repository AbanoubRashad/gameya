import "server-only";
import { db } from "@/lib/db";
import { anonymize, daysBetween, startOfDayUTC } from "@/lib/format";
import { slotKind } from "@/lib/fees";

/** Current round of a circle (1..n), or 0 while forming. */
export function currentRound(c: { status: string; startDate: Date; months: number }, now = new Date()) {
  if (c.status === "FORMING") return 0;
  const s = c.startDate;
  const r = (now.getUTCFullYear() - s.getUTCFullYear()) * 12 + (now.getUTCMonth() - s.getUTCMonth()) + 1;
  return Math.max(1, Math.min(c.months, r));
}

const UNPAID = ["DUE", "LATE", "COVERED"] as const;

export async function getDashboard(userId: string, now = new Date()) {
  const [user, memberships, feed] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, include: { credit: true } }),
    db.membership.findMany({
      where: { userId },
      include: {
        circle: { include: { _count: { select: { memberships: true } } } },
        slot: true,
        payout: true,
        installments: { orderBy: { monthIndex: "asc" } },
      },
      orderBy: { createdAt: "asc" },
    }),
    db.notification.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  const circles = memberships.map((m) => {
    const round = currentRound(m.circle, now);
    return {
      membershipId: m.id,
      circleId: m.circleId,
      name: m.circle.name ?? "جمعية",
      image: m.circle.image ?? "balcony",
      status: m.circle.status,
      months: m.circle.months,
      members: m.circle._count.memberships,
      payoutAmount: m.circle.payoutAmount,
      slot: m.slot.position,
      feePct: Number(m.slot.feePct),
      kind: slotKind(m.circle.months, m.slot.position),
      round,
      payoutStatus: m.payout?.status ?? "SCHEDULED",
      payoutDate: m.payout?.scheduledFor ?? null,
      payoutSentAt: m.payout?.sentAt ?? null,
      paymentMethod: m.paymentMethod,
    };
  });

  // Next unpaid installment across all circles (late first, then soonest due).
  const unpaid = memberships
    .flatMap((m) => m.installments.filter((i) => (UNPAID as readonly string[]).includes(i.status)).map((i) => ({ i, m })))
    .sort((a, b) => a.i.dueDate.getTime() - b.i.dueDate.getTime() || b.i.amount - a.i.amount);
  const next = unpaid[0]
    ? {
        installmentId: unpaid[0].i.id,
        circleId: unpaid[0].m.circleId,
        circleName: unpaid[0].m.circle.name ?? "جمعية",
        monthIndex: unpaid[0].i.monthIndex,
        amount: unpaid[0].i.amount,
        dueDate: unpaid[0].i.dueDate,
        status: unpaid[0].i.status,
        days: daysBetween(startOfDayUTC(now), unpaid[0].i.dueDate),
        feePct: Number(unpaid[0].m.slot.feePct),
        kind: slotKind(unpaid[0].m.circle.months, unpaid[0].m.slot.position),
        paymentMethod: unpaid[0].m.paymentMethod,
      }
    : null;

  return {
    user: { id: user.id, name: user.name, role: user.role },
    credit: user.credit ?? { score: 70, onTimeCount: 0, lateCount: 0, earlySlotsUnlocked: false, maxPayout: 5_000_000 },
    circles,
    next,
    feed,
    activeCount: circles.filter((c) => c.status !== "COMPLETED").length,
  };
}

export type Dashboard = Awaited<ReturnType<typeof getDashboard>>;

/**
 * Circle detail, only for members of that circle. Fellow members are anonymised
 * (first name + initial); the viewer sees their own full name.
 */
export async function getCircleDetail(circleId: string, userId: string, now = new Date()) {
  const mine = await db.membership.findFirst({ where: { circleId, userId }, select: { id: true } });
  if (!mine) return null;

  const circle = await db.circle.findUniqueOrThrow({
    where: { id: circleId },
    include: {
      slots: {
        orderBy: { position: "asc" },
        include: {
          membership: {
            include: {
              user: { select: { id: true, name: true } },
              payout: true,
              installments: { orderBy: { monthIndex: "asc" } },
            },
          },
        },
      },
    },
  });

  const round = currentRound(circle, now);
  const viewName = (u: { id: string; name: string }) => (u.id === userId ? u.name : anonymize(u.name));

  const floors = circle.slots.map((s) => {
    const m = s.membership;
    return {
      position: s.position,
      feePct: Number(s.feePct),
      name: m ? viewName(m.user) : null,
      isMe: m?.user.id === userId,
      payoutStatus: m?.payout?.status ?? null,
      payoutDate: m?.payout?.scheduledFor ?? null,
    };
  });

  const ledgerRound = round || 1;
  const ledger = circle.slots
    .filter((s) => s.membership)
    .map((s) => {
      const m = s.membership!;
      const inst = m.installments.find((i) => i.monthIndex === ledgerRound)!;
      return {
        installmentId: inst?.id,
        name: viewName(m.user),
        isMe: m.user.id === userId,
        status: inst?.status ?? "DUE",
        amount: inst?.amount ?? 0,
        potShare: inst ? inst.amount - inst.feeAmount : 0,
        paidAt: inst?.paidAt ?? null,
        dueDate: inst?.dueDate ?? null,
      };
    });

  const me = circle.slots.find((s) => s.membership?.user.id === userId)!;
  const receiver = circle.slots.find((s) => s.position === ledgerRound)?.membership?.user;

  return {
    id: circle.id,
    name: circle.name ?? "جمعية",
    status: circle.status,
    months: circle.months,
    payoutAmount: circle.payoutAmount,
    startDate: circle.startDate,
    round,
    ledgerRound,
    filled: circle.slots.filter((s) => s.membership).length,
    floors,
    ledger,
    receiverName: receiver ? viewName(receiver) : null,
    me: {
      membershipId: me.membership!.id,
      slot: me.position,
      feePct: Number(me.feePct),
      kind: slotKind(circle.months, me.position),
      payoutStatus: me.membership!.payout?.status ?? "SCHEDULED",
      payoutDate: me.membership!.payout?.scheduledFor ?? null,
      installments: me.membership!.installments.map((i) => ({
        id: i.id,
        monthIndex: i.monthIndex,
        dueDate: i.dueDate,
        amount: i.amount,
        status: i.status,
        paidAt: i.paidAt,
      })),
    },
  };
}

export type CircleDetail = NonNullable<Awaited<ReturnType<typeof getCircleDetail>>>;
