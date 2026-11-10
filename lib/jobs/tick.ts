import { FEES } from "@/config/fees";
import { daysBetween, money, startOfDayUTC } from "@/lib/format";
import { potShare, settleInstallment, type JobContext } from "./core";

export interface TickSummary {
  reminders: number;
  charged: number;
  chargeFailed: number;
  approved: number;
  markedLate: number;
  covered: number;
  payoutsSent: number;
  completed: number;
}

/** Transfers in PROCESSING are auto-approved by the mock reviewer after this many days. */
export const REVIEW_DAYS = 2;

/**
 * The daily job. Idempotent: running it twice on the same day changes nothing the second time.
 * Order per circle: reminders → mock review → auto-charge (CARD) → mark late → payouts (cover, subsidy, send).
 */
export async function tick(ctx: JobContext): Promise<TickSummary> {
  const { repo, payments } = ctx;
  const cfg = ctx.cfg ?? FEES;
  const today = startOfDayUTC(ctx.now);
  const s: TickSummary = { reminders: 0, charged: 0, chargeFailed: 0, approved: 0, markedLate: 0, covered: 0, payoutsSent: 0, completed: 0 };

  for (const circle of await repo.activeCircles()) {
    let insts = await repo.installments(circle.id);

    // 1. Reminders: 2 days before and on the due date.
    for (const i of insts) {
      if (i.status !== "DUE") continue;
      const d = daysBetween(today, i.dueDate);
      if (d !== 2 && d !== 0) continue;
      const created = await repo.notify({
        userId: i.userId,
        kind: "REMINDER",
        title: "تذكير",
        body: `قسط ${circle.name} ${d === 0 ? "النهارده" : "بعد يومين"} · ${money(i.amount, "ar")}`,
        data: { circle: circle.name, due: i.dueDate.toISOString(), amount: i.amount },
        dedupeKey: `remind:${i.id}:${d}`,
        at: ctx.now,
      });
      if (created) s.reminders++;
    }

    // 2. Mock review of manual transfers.
    for (const i of insts) {
      if (i.status === "PROCESSING" && i.paidAt && daysBetween(i.paidAt, today) >= REVIEW_DAYS) {
        if ((await settleInstallment(ctx, i, circle.name)) !== "noop") s.approved++;
      }
    }

    // 3. Auto-charge CARD members (due, late or covered).
    insts = await repo.installments(circle.id);
    for (const i of insts) {
      if (i.paymentMethod !== "CARD") continue;
      if (!["DUE", "LATE", "COVERED"].includes(i.status)) continue;
      if (i.dueDate.getTime() > today.getTime()) continue;
      const res = await payments.charge({ installmentId: i.id, userId: i.userId, amount: i.amount, method: i.paymentMethod });
      if (res.ok) {
        const outcome = await settleInstallment(ctx, i, circle.name);
        if (outcome === "paid" || outcome === "recovered") {
          s.charged++;
          await repo.notify({
            userId: i.userId,
            kind: outcome === "recovered" ? "RECOVERED" : "AUTO_PAID",
            title: "القسط اتدفع",
            body: `اتدفع أوتوماتيك من كارت جمعية · ${money(i.amount, "ar")}`,
            data: { circle: circle.name, amount: i.amount, month: i.dueDate.toISOString() },
            dedupeKey: `paid:${i.id}`,
            at: ctx.now,
          });
        }
      } else {
        s.chargeFailed++;
        await repo.notify({
          userId: i.userId,
          kind: "CHARGE_FAILED",
          title: "الدفع منفعش",
          body: `مقدرناش نخصم قسط ${circle.name} من الكارت`,
          data: { circle: circle.name, amount: i.amount },
          dedupeKey: `fail:${i.id}:${today.toISOString().slice(0, 10)}`,
          at: ctx.now,
        });
      }
    }

    // 4. Unpaid past the due date → LATE (score −5).
    insts = await repo.installments(circle.id);
    for (const i of insts) {
      if (i.status !== "DUE" || i.dueDate.getTime() >= today.getTime()) continue;
      if (await repo.transitionInstallment(i.id, ["DUE"], "LATE")) {
        s.markedLate++;
        await repo.adjustScore(i.userId, -5, "late");
        await repo.audit("installment.late", "Installment", i.id, { dueDate: i.dueDate.toISOString() });
        await repo.notify({
          userId: i.userId,
          kind: "LATE",
          title: "قسطك اتأخر",
          body: `قسط ${circle.name} لسه مدفعش · ${money(i.amount, "ar")}`,
          data: { circle: circle.name, amount: i.amount },
          dedupeKey: `late:${i.id}`,
          at: ctx.now,
        });
      }
    }

    // 5. Payout day: cover late shares from the reserve, top up discounts, send the payout in full.
    const payouts = await repo.payouts(circle.id);
    for (const p of payouts.sort((a, b) => a.slot - b.slot)) {
      if (p.status !== "SCHEDULED" || p.scheduledFor.getTime() > today.getTime()) continue;
      insts = await repo.installments(circle.id);

      for (const i of insts) {
        if (i.status !== "LATE" || i.monthIndex > p.slot) continue;
        if (await repo.transitionInstallment(i.id, ["LATE"], "COVERED")) {
          s.covered++;
          await repo.addReserve({ circleId: circle.id, installmentId: i.id, amount: -potShare(i), reason: "DEFAULT_COVER", at: ctx.now });
          await repo.audit("installment.covered", "Installment", i.id, { amount: potShare(i) });
          await repo.notify({
            userId: i.userId,
            kind: "COVERED",
            title: "جمعية غطّت قسطك",
            body: `غطّينا نصيبك في ${circle.name}. ادفعه في أقرب وقت عشان تقييمك.`,
            data: { circle: circle.name, amount: i.amount },
            dedupeKey: `covered:${i.id}`,
            at: ctx.now,
          });
        }
      }

      // Pot for this month = members' pot shares (paid, processing or covered). The reserve tops up the discounts.
      const month = insts.filter((i) => i.monthIndex === p.slot);
      const pot = month.reduce((sum, i) => sum + potShare(i), 0);
      const shortfall = p.amount - pot;
      if (shortfall !== 0) {
        await repo.addReserve({ circleId: circle.id, payoutId: p.id, amount: -shortfall, reason: "DISCOUNT_SUBSIDY", at: ctx.now });
      }

      const res = await payments.payout({ payoutId: p.id, userId: p.userId, amount: p.amount });
      if (res.ok && (await repo.markPayoutSent(p.id, ctx.now))) {
        s.payoutsSent++;
        if (p.paymentMethod === "CARD") await repo.cardTxn(p.userId, "PAYOUT_IN", p.amount, circle.name, ctx.now);
        await repo.audit("payout.sent", "Payout", p.id, { amount: p.amount, slot: p.slot });
        await repo.notify({
          userId: p.userId,
          kind: "PAYOUT",
          title: "قبضك نزل!",
          body: `${money(p.amount, "ar")} من ${circle.name}`,
          data: { circle: circle.name, amount: p.amount, method: p.paymentMethod },
          dedupeKey: `payout:${p.id}`,
          at: ctx.now,
        });
      }
    }

    const after = await repo.payouts(circle.id);
    if (after.length > 0 && after.every((p) => p.status === "SENT")) {
      await repo.completeCircle(circle.id);
      s.completed++;
    }
  }

  await repo.audit("cron.tick", "System", today.toISOString().slice(0, 10), { ...s, cfgPayoutDay: cfg.payoutDay });
  return s;
}
