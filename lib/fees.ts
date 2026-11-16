import { FEES, type FeeConfig } from "@/config/fees";

/**
 * Pure fee engine. All amounts are integer EGP piasters (×100).
 *
 * For `n` months and slot `s` (1-based), with `third = floor(n/3)`:
 *  - early  (s <= third):      fee on the payout, spread evenly over installments 1..s
 *  - middle:                   no fee, no discount
 *  - late   (s > n - third):   discount on every installment
 * Each installment is rounded down; leftover piasters go on the last installment,
 * so the schedule always sums to the exact total.
 */

export type SlotKind = "early" | "middle" | "late";

export interface ScheduleInput {
  /** Payout amount in piasters. */
  amount: number;
  /** Number of months (= members = slots). */
  n: number;
  /** 1-based slot (the month you get paid). */
  slot: number;
  /** First installment month. Any day; normalised to the 1st (UTC). */
  startDate: Date;
}

export interface ScheduledInstallment {
  monthIndex: number;
  dueDate: Date;
  /** Total due this month, piasters. */
  amount: number;
  /** Portion of `amount` that is the early-slot fee. */
  feeAmount: number;
}

export interface Schedule {
  kind: SlotKind;
  /** Signed percentage: positive = fee on payout, negative = discount on installments, 0 = free. */
  feePct: number;
  /** Fee (early) or saving (late) in piasters, always >= 0. */
  feeTotal: number;
  installments: ScheduledInstallment[];
  payoutDate: Date;
  /** Sum of all installments, piasters. */
  totalPaid: number;
}

const EPS = 1e-9;

export function third(n: number): number {
  return Math.floor(n / 3);
}

export function slotKind(n: number, slot: number): SlotKind {
  const t = third(n);
  if (slot <= t) return "early";
  if (slot > n - t) return "late";
  return "middle";
}

/** Signed fee percentage for a slot (+fee, −discount, 0). */
export function slotFeePct(n: number, slot: number, cfg: FeeConfig = FEES): number {
  assertShape(n, slot);
  const t = third(n);
  const steps = Math.max(t - 1, 1);
  const kind = slotKind(n, slot);
  if (kind === "early") {
    return cfg.earlyMaxPct - ((slot - 1) * (cfg.earlyMaxPct - cfg.earlyMinPct)) / steps;
  }
  if (kind === "late") {
    const k = slot - (n - t) - 1;
    return -(cfg.lateMinPct + (k * (cfg.lateMaxPct - cfg.lateMinPct)) / steps);
  }
  return 0;
}

/** First day of the month `offset` months after `d`, at `day` (UTC). */
export function monthDate(d: Date, offset: number, day = 1): Date {
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + offset, day));
}

/** Split `total` into `parts` integer pieces, each rounded down, remainder on the last. */
export function splitDown(total: number, parts: number): number[] {
  const each = Math.floor(total / parts + EPS);
  const out = Array.from({ length: parts }, () => each);
  out[parts - 1] += total - each * parts;
  return out;
}

export function buildSchedule(input: ScheduleInput, cfg: FeeConfig = FEES): Schedule {
  const { amount, n, slot } = input;
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new RangeError("amount must be a positive integer number of piasters");
  }
  assertShape(n, slot);

  const kind = slotKind(n, slot);
  const feePct = slotFeePct(n, slot, cfg);
  const start = monthDate(input.startDate, 0);

  // Base (what goes to the pot) and the fee/discount, both exact integers.
  let base = amount;
  let fee = 0;
  let feeTotal = 0;
  if (kind === "early") {
    fee = Math.round((amount * feePct) / 100);
    feeTotal = fee;
  } else if (kind === "late") {
    base = Math.round((amount * (100 + feePct)) / 100);
    feeTotal = amount - base;
  }

  // Ideal per-installment values, rounded down; remainder on the last one.
  const baseParts = Array.from({ length: n }, () => Math.floor(base / n + EPS));
  const feeParts = Array.from({ length: n }, (_, i) => (i < slot && fee > 0 ? Math.floor(fee / slot + EPS) : 0));
  const total = base + fee;
  const roughSum = baseParts.reduce((a, b) => a + b, 0) + feeParts.reduce((a, b) => a + b, 0);
  const feeRemainder = fee - feeParts.reduce((a, b) => a + b, 0);

  const installments: ScheduledInstallment[] = baseParts.map((b, i) => ({
    monthIndex: i + 1,
    dueDate: monthDate(start, i, cfg.dueDay),
    amount: b + feeParts[i],
    feeAmount: feeParts[i],
  }));
  const last = installments[n - 1];
  last.amount += total - roughSum;
  last.feeAmount += feeRemainder;

  return {
    kind,
    feePct,
    feeTotal,
    installments,
    payoutDate: monthDate(start, slot - 1, cfg.payoutDay),
    totalPaid: total,
  };
}

/** Compact summary used by the calculator, the join wizard and the contract. */
export interface ScheduleSummary {
  kind: SlotKind;
  feePct: number;
  feeTotal: number;
  /** Installment for months 1..s (early) or every month (middle/late). */
  firstInstallment: number;
  /** Installment for months s+1..n (early), else same as first. 0 when none remain. */
  restInstallment: number;
  totalPaid: number;
  payoutDate: Date;
}

export function summarize(schedule: Schedule, slot: number): ScheduleSummary {
  const ins = schedule.installments;
  const n = ins.length;
  return {
    kind: schedule.kind,
    feePct: schedule.feePct,
    feeTotal: schedule.feeTotal,
    firstInstallment: ins[0].amount,
    restInstallment: schedule.kind === "early" ? (slot < n ? ins[slot].amount : 0) : ins[0].amount,
    totalPaid: schedule.totalPaid,
    payoutDate: schedule.payoutDate,
  };
}

/** Approximate monthly installment with no fee/discount (used on the duration step). */
export function approxInstallment(amount: number, n: number): number {
  return Math.floor(amount / n + EPS);
}

export function isEarlyLocked(slot: number, cfg: FeeConfig = FEES): boolean {
  return slot <= cfg.earlyLockedSlots;
}

/**
 * Take a flat discount (e.g. a referral reward) off one installment.
 * It only comes off the pot share — never the fee portion — and never below zero.
 * The reserve makes the pot whole on payout day, like the late-slot discounts.
 */
export function discountInstallment(amount: number, feeAmount: number, discount: number): { amount: number; applied: number } {
  const applied = Math.max(0, Math.min(Math.floor(discount), amount - feeAmount));
  return { amount: amount - applied, applied };
}

function assertShape(n: number, slot: number) {
  if (!Number.isInteger(n) || n < 2) throw new RangeError("n must be an integer >= 2");
  if (!Number.isInteger(slot) || slot < 1 || slot > n) throw new RangeError("slot must be within 1..n");
}
