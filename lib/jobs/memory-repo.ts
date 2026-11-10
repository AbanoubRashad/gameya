import type { CircleRow, InstallmentRow, InstallmentStatus, NotificationInput, PayoutRow, ReserveInput, TickRepo } from "./types";

/** In-memory TickRepo for fake-clock tests and simulations. */
export class MemoryTickRepo implements TickRepo {
  circles: (CircleRow & { status: "ACTIVE" | "COMPLETED" })[] = [];
  insts: InstallmentRow[] = [];
  pays: PayoutRow[] = [];
  reserve: ReserveInput[] = [];
  notes: NotificationInput[] = [];
  scores = new Map<string, number>();
  cards: { userId: string; kind: string; amount: number }[] = [];
  audits: { action: string; entityId: string }[] = [];
  failing = new Set<string>();

  async activeCircles() {
    return this.circles.filter((c) => c.status === "ACTIVE").map((c) => ({ ...c }));
  }
  async installments(circleId: string) {
    return this.insts.filter((i) => i.circleId === circleId).map((i) => ({ ...i }));
  }
  async installment(id: string) {
    const i = this.insts.find((x) => x.id === id);
    return i ? { ...i } : null;
  }
  async payouts(circleId: string) {
    return this.pays.filter((p) => p.circleId === circleId).map((p) => ({ ...p }));
  }
  async transitionInstallment(id: string, from: InstallmentStatus[], to: InstallmentStatus, paidAt?: Date | null) {
    const i = this.insts.find((x) => x.id === id);
    if (!i || !from.includes(i.status)) return false;
    i.status = to;
    if (paidAt !== undefined) i.paidAt = paidAt;
    return true;
  }
  async addReserve(e: ReserveInput) {
    const dup = this.reserve.some(
      (r) => r.reason === e.reason && ((e.installmentId && r.installmentId === e.installmentId) || (e.payoutId && r.payoutId === e.payoutId)),
    );
    if (dup) return false;
    this.reserve.push(e);
    return true;
  }
  async markPayoutSent(id: string) {
    const p = this.pays.find((x) => x.id === id);
    if (!p || p.status === "SENT") return false;
    p.status = "SENT";
    return true;
  }
  async adjustScore(userId: string, delta: number) {
    const cur = this.scores.get(userId) ?? 70;
    this.scores.set(userId, Math.max(0, Math.min(100, cur + delta)));
  }
  async notify(n: NotificationInput) {
    if (this.notes.some((x) => x.dedupeKey === n.dedupeKey)) return false;
    this.notes.push(n);
    return true;
  }
  async cardTxn(userId: string, kind: string, amount: number) {
    this.cards.push({ userId, kind, amount });
  }
  async completeCircle(id: string) {
    const c = this.circles.find((x) => x.id === id);
    if (c) c.status = "COMPLETED";
  }
  async audit(action: string, _entity: string, entityId: string) {
    this.audits.push({ action, entityId });
  }
  async isPaymentFailing(userId: string) {
    return this.failing.has(userId);
  }

  reserveBalance(circleId?: string) {
    return this.reserve.filter((r) => !circleId || r.circleId === circleId).reduce((s, r) => s + r.amount, 0);
  }
}
