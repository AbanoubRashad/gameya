import { FEES, type FeeConfig } from "@/config/fees";
import { money, startOfDayUTC } from "@/lib/format";
import type { PaymentProvider } from "@/lib/providers/payment";
import type { InstallmentRow, TickRepo } from "./types";

export interface JobContext {
  repo: TickRepo;
  payments: PaymentProvider;
  now: Date;
  cfg?: FeeConfig;
}

/** The share of an installment that belongs in the pot (fee portion excluded). */
export const potShare = (i: Pick<InstallmentRow, "amount" | "feeAmount">) => i.amount - i.feeAmount;

export function lateFeeFor(i: Pick<InstallmentRow, "amount">, cfg: FeeConfig = FEES) {
  return Math.round((i.amount * cfg.lateFeePct) / 100);
}

export function isOnTime(i: Pick<InstallmentRow, "dueDate">, at: Date) {
  return startOfDayUTC(at).getTime() <= startOfDayUTC(i.dueDate).getTime();
}

export type PayOutcome = "paid" | "recovered" | "already_paid" | "noop";

/**
 * Settle an installment that has just been paid (auto-charge, "pay now", or an approved transfer).
 *  - DUE / PROCESSING / LATE → PAID. On time: score +1.
 *  - COVERED → PAID, and the reserve gets its money back (RECOVERY) plus a LATE_FEE.
 *  - LATE (not yet covered) → PAID plus a LATE_FEE.
 * The fee portion of early-slot installments always goes to the reserve as FEE_INCOME.
 * Safe to call twice: transitions are conditional and reserve entries are unique.
 */
export async function settleInstallment(ctx: JobContext, inst: InstallmentRow, circleName: string): Promise<PayOutcome> {
  const { repo, now } = ctx;
  const cfg = ctx.cfg ?? FEES;
  if (inst.status === "PAID") return "already_paid";

  const changed = await repo.transitionInstallment(inst.id, [inst.status], "PAID", inst.status === "PROCESSING" && inst.paidAt ? inst.paidAt : now);
  if (!changed) return "noop";
  const paidAt = inst.status === "PROCESSING" && inst.paidAt ? inst.paidAt : now;

  if (inst.feeAmount > 0) {
    await repo.addReserve({ circleId: inst.circleId, installmentId: inst.id, amount: inst.feeAmount, reason: "FEE_INCOME", at: now });
  }

  let outcome: PayOutcome = "paid";
  if (inst.status === "COVERED") {
    await repo.addReserve({ circleId: inst.circleId, installmentId: inst.id, amount: potShare(inst), reason: "RECOVERY", at: now });
    outcome = "recovered";
  }
  if (inst.status === "COVERED" || inst.status === "LATE") {
    await repo.addReserve({ circleId: inst.circleId, installmentId: inst.id, amount: lateFeeFor(inst, cfg), reason: "LATE_FEE", at: now });
  } else if (isOnTime(inst, paidAt)) {
    await repo.adjustScore(inst.userId, +1, "onTime");
  }

  if (inst.paymentMethod === "CARD") {
    await repo.cardTxn(inst.userId, "INSTALLMENT_OUT", -inst.amount, circleName, now);
  }
  await repo.audit(outcome === "recovered" ? "installment.recovered" : "installment.paid", "Installment", inst.id, {
    from: inst.status,
    amount: inst.amount,
  });
  return outcome;
}

/** User-initiated payment ("ادفع دلوقتي"). Goes through the payment provider. */
export async function payNow(ctx: JobContext, installmentId: string, circleName: string): Promise<{ ok: boolean; outcome?: PayOutcome; error?: string }> {
  const inst = await ctx.repo.installment(installmentId);
  if (!inst) return { ok: false, error: "not_found" };
  if (inst.status === "PAID") return { ok: true, outcome: "already_paid" };
  const res = await ctx.payments.charge({ installmentId: inst.id, userId: inst.userId, amount: inst.amount, method: inst.paymentMethod });
  if (!res.ok) {
    await ctx.repo.audit("installment.charge_failed", "Installment", inst.id, { error: res.error });
    return { ok: false, error: res.error };
  }
  const outcome = await settleInstallment(ctx, inst, circleName);
  await ctx.repo.notify({
    userId: inst.userId,
    kind: outcome === "recovered" ? "RECOVERED" : "PAID",
    title: "القسط اتدفع",
    body: `${circleName} · ${money(inst.amount, "ar")}`,
    data: { circle: circleName, amount: inst.amount },
    dedupeKey: `paid:${inst.id}`,
    at: ctx.now,
  });
  return { ok: true, outcome };
}
