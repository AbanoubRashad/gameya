/**
 * Storage-agnostic view of the data the jobs need. `PrismaTickRepo` backs it in
 * production; `MemoryTickRepo` backs it in fake-clock tests.
 */
export type InstallmentStatus = "DUE" | "PROCESSING" | "PAID" | "LATE" | "COVERED";
export type ReserveReason = "DEFAULT_COVER" | "RECOVERY" | "FEE_INCOME" | "LATE_FEE" | "DISCOUNT_SUBSIDY";

export interface CircleRow {
  id: string;
  name: string;
  months: number;
  payoutAmount: number;
}

export interface InstallmentRow {
  id: string;
  circleId: string;
  membershipId: string;
  userId: string;
  paymentMethod: string;
  monthIndex: number;
  dueDate: Date;
  amount: number;
  feeAmount: number;
  status: InstallmentStatus;
  /** For PAID: when paid. For PROCESSING: when the transfer was submitted. */
  paidAt: Date | null;
}

export interface PayoutRow {
  id: string;
  circleId: string;
  membershipId: string;
  userId: string;
  paymentMethod: string;
  slot: number;
  amount: number;
  scheduledFor: Date;
  status: "SCHEDULED" | "SENT";
}

export interface ReserveInput {
  circleId: string;
  installmentId?: string;
  payoutId?: string;
  amount: number;
  reason: ReserveReason;
  at: Date;
}

export interface NotificationInput {
  userId: string;
  kind: string;
  title: string;
  body: string;
  data?: Record<string, unknown>;
  dedupeKey: string;
  at: Date;
}

export interface TickRepo {
  activeCircles(): Promise<CircleRow[]>;
  installments(circleId: string): Promise<InstallmentRow[]>;
  installment(id: string): Promise<InstallmentRow | null>;
  payouts(circleId: string): Promise<PayoutRow[]>;
  /** Conditional transition: only applies when the current status is in `from`. Returns whether it changed. */
  transitionInstallment(id: string, from: InstallmentStatus[], to: InstallmentStatus, paidAt?: Date | null): Promise<boolean>;
  /** Idempotent per (installmentId|payoutId, reason). Returns false if it already existed. */
  addReserve(e: ReserveInput): Promise<boolean>;
  markPayoutSent(id: string, at: Date): Promise<boolean>;
  adjustScore(userId: string, delta: number, kind: "onTime" | "late"): Promise<void>;
  /** Idempotent per dedupeKey. Returns false if it already existed. */
  notify(n: NotificationInput): Promise<boolean>;
  cardTxn(userId: string, kind: "PAYOUT_IN" | "INSTALLMENT_OUT", amount: number, label: string, at: Date): Promise<void>;
  completeCircle(id: string): Promise<void>;
  audit(action: string, entity: string, entityId: string, meta?: Record<string, unknown>): Promise<void>;
  isPaymentFailing(userId: string): Promise<boolean>;
}
