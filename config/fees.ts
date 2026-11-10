/**
 * Demo values only. Not a financial offer.
 * Percentages are applied by the pure fee engine in `lib/fees.ts`.
 */
export const FEES = {
  /** Fee on the payout amount for the early third of slots. */
  earlyMaxPct: 8,
  earlyMinPct: 4,
  /** Discount on every installment for the late third of slots. */
  lateMinPct: 2,
  lateMaxPct: 4,
  /** Payout amounts in EGP. */
  amounts: [10000, 20000, 50000, 100000, 150000, 200000],
  durations: [6, 10, 12],
  /** First N slots need an extra income document and a commitment score >= `earlyUnlockScore`. */
  earlyLockedSlots: 2,
  earlyUnlockScore: 75,
  /** Late-fee charged on recovery, as % of the late installment. */
  lateFeePct: 1,
  /** Day of month installments are due, and the day the month's payout is sent. */
  dueDay: 1,
  payoutDay: 20,
  /** Referral discount (EGP) for both sides, applied to the first installment. */
  referralDiscount: 100,
} as const;

export type FeeConfig = typeof FEES;
