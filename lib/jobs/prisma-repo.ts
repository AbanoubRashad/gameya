import { Prisma, type PrismaClient } from "@prisma/client";
import { FEES } from "@/config/fees";
import type { InstallmentRow, InstallmentStatus, NotificationInput, PayoutRow, ReserveInput, TickRepo } from "./types";

const instInclude = { membership: { select: { circleId: true, userId: true, paymentMethod: true } } } as const;

type InstWithM = Prisma.InstallmentGetPayload<{ include: typeof instInclude }>;

function toRow(i: InstWithM): InstallmentRow {
  return {
    id: i.id,
    circleId: i.membership.circleId,
    membershipId: i.membershipId,
    userId: i.membership.userId,
    paymentMethod: i.membership.paymentMethod,
    monthIndex: i.monthIndex,
    dueDate: i.dueDate,
    amount: i.amount,
    feeAmount: i.feeAmount,
    status: i.status,
    paidAt: i.paidAt,
  };
}

const isUniqueViolation = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

export class PrismaTickRepo implements TickRepo {
  constructor(
    private db: PrismaClient,
    private actorId: string | null = null,
  ) {}

  async activeCircles() {
    const cs = await this.db.circle.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true, months: true, payoutAmount: true } });
    return cs.map((c) => ({ ...c, name: c.name ?? "جمعية" }));
  }

  async installments(circleId: string) {
    const rows = await this.db.installment.findMany({ where: { membership: { circleId } }, include: instInclude });
    return rows.map(toRow);
  }

  async installment(id: string) {
    const r = await this.db.installment.findUnique({ where: { id }, include: instInclude });
    return r ? toRow(r) : null;
  }

  async payouts(circleId: string): Promise<PayoutRow[]> {
    const rows = await this.db.payout.findMany({
      where: { membership: { circleId } },
      include: { membership: { select: { circleId: true, userId: true, paymentMethod: true, slot: { select: { position: true } } } } },
    });
    return rows.map((p) => ({
      id: p.id,
      circleId: p.membership.circleId,
      membershipId: p.membershipId,
      userId: p.membership.userId,
      paymentMethod: p.membership.paymentMethod,
      slot: p.membership.slot.position,
      amount: p.amount,
      scheduledFor: p.scheduledFor,
      status: p.status,
    }));
  }

  async transitionInstallment(id: string, from: InstallmentStatus[], to: InstallmentStatus, paidAt?: Date | null) {
    const r = await this.db.installment.updateMany({
      where: { id, status: { in: from } },
      data: { status: to, ...(paidAt !== undefined ? { paidAt } : {}) },
    });
    return r.count === 1;
  }

  async addReserve(e: ReserveInput) {
    try {
      await this.db.reserveEntry.create({
        data: { circleId: e.circleId, installmentId: e.installmentId ?? null, payoutId: e.payoutId ?? null, amount: e.amount, reason: e.reason, at: e.at },
      });
      return true;
    } catch (err) {
      if (isUniqueViolation(err)) return false;
      throw err;
    }
  }

  async markPayoutSent(id: string, at: Date) {
    const r = await this.db.payout.updateMany({ where: { id, status: "SCHEDULED" }, data: { status: "SENT", sentAt: at } });
    return r.count === 1;
  }

  async adjustScore(userId: string, delta: number, kind: "onTime" | "late") {
    const cp = await this.db.creditProfile.upsert({ where: { userId }, update: {}, create: { userId } });
    const score = Math.max(0, Math.min(100, cp.score + delta));
    const kyc = await this.db.kycStatus.findUnique({ where: { userId } });
    await this.db.creditProfile.update({
      where: { userId },
      data: {
        score,
        earlySlotsUnlocked: score >= FEES.earlyUnlockScore && !!kyc?.extraDocUploaded,
        ...(kind === "onTime" ? { onTimeCount: { increment: 1 } } : { lateCount: { increment: 1 } }),
      },
    });
  }

  async notify(n: NotificationInput) {
    try {
      await this.db.notification.create({
        data: {
          userId: n.userId,
          kind: n.kind,
          title: n.title,
          body: n.body,
          data: (n.data ?? undefined) as Prisma.InputJsonValue | undefined,
          dedupeKey: n.dedupeKey,
          createdAt: n.at,
        },
      });
      console.info(`[mock-whatsapp] → ${n.userId}: ${n.title} — ${n.body}`);
      return true;
    } catch (err) {
      if (isUniqueViolation(err)) return false;
      throw err;
    }
  }

  async cardTxn(userId: string, kind: "PAYOUT_IN" | "INSTALLMENT_OUT", amount: number, label: string, at: Date) {
    await this.db.cardTxn.create({ data: { userId, kind, amount, label, at } });
  }

  async completeCircle(id: string) {
    await this.db.circle.updateMany({ where: { id, status: "ACTIVE" }, data: { status: "COMPLETED" } });
  }

  async audit(action: string, entity: string, entityId: string, meta?: Record<string, unknown>) {
    await this.db.auditLog.create({ data: { actorId: this.actorId, action, entity, entityId, meta: (meta ?? undefined) as Prisma.InputJsonValue | undefined } });
  }

  async isPaymentFailing(userId: string) {
    const u = await this.db.user.findUnique({ where: { id: userId }, select: { forcePaymentFailure: true } });
    return !!u?.forcePaymentFailure;
  }
}
