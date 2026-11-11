import { beforeEach, describe, expect, it } from "vitest";
import { buildSchedule, monthDate } from "@/lib/fees";
import { tick } from "@/lib/jobs/tick";
import { lateFeeFor, payNow, settleInstallment } from "@/lib/jobs/core";
import { MemoryTickRepo } from "@/lib/jobs/memory-repo";
import { MockPaymentProvider } from "@/lib/providers/payment";

const START = new Date(Date.UTC(2027, 0, 1));
const AMOUNT = 2_000_000; // 20,000 EGP
const N = 10;

function makeCircle(repo: MemoryTickRepo, opts: { method?: (slot: number) => string } = {}) {
  repo.circles.push({ id: "c1", name: "جمعية الاختبار", months: N, payoutAmount: AMOUNT, status: "ACTIVE" });
  for (let slot = 1; slot <= N; slot++) {
    const s = buildSchedule({ amount: AMOUNT, n: N, slot, startDate: START });
    const method = opts.method?.(slot) ?? "CARD";
    for (const i of s.installments) {
      repo.insts.push({
        id: `i${slot}-${i.monthIndex}`,
        circleId: "c1",
        membershipId: `m${slot}`,
        userId: `u${slot}`,
        paymentMethod: method,
        monthIndex: i.monthIndex,
        dueDate: i.dueDate,
        amount: i.amount,
        feeAmount: i.feeAmount,
        status: "DUE",
        paidAt: null,
      });
    }
    repo.pays.push({
      id: `p${slot}`,
      circleId: "c1",
      membershipId: `m${slot}`,
      userId: `u${slot}`,
      paymentMethod: method,
      slot,
      amount: AMOUNT,
      scheduledFor: s.payoutDate,
      status: "SCHEDULED",
    });
  }
}

function ctxFor(repo: MemoryTickRepo, now: Date) {
  return { repo, payments: new MockPaymentProvider((u) => repo.failing.has(u)), now };
}

const day = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000);
const sumBy = (repo: MemoryTickRepo, reason: string) => repo.reserve.filter((r) => r.reason === reason).reduce((s, r) => s + r.amount, 0);

describe("tick — full 10-month circle with 2 defaults (fake clock)", () => {
  let repo: MemoryTickRepo;
  beforeEach(() => {
    repo = new MemoryTickRepo();
    makeCircle(repo);
  });

  it("sends every payout in full and the reserve matches the expected ledger", async () => {
    const end = monthDate(START, N, 5);
    for (let d = START; d <= end; d = day(d, 1)) {
      // u3 (slot 3, early) can't pay in months 3–4, then catches up. u8 (slot 8, late) stops paying from month 6.
      const m = (d.getUTCFullYear() - 2027) * 12 + d.getUTCMonth() + 1;
      if (m >= 3 && m <= 4) repo.failing.add("u3");
      else repo.failing.delete("u3");
      if (m >= 6) repo.failing.add("u8");

      const first = await tick(ctxFor(repo, d));
      const snapshot = JSON.stringify([repo.insts, repo.pays, repo.reserve, repo.notes.length]);
      const second = await tick(ctxFor(repo, d)); // idempotent
      expect(JSON.stringify([repo.insts, repo.pays, repo.reserve, repo.notes.length])).toBe(snapshot);
      expect(second.payoutsSent + second.covered + second.markedLate + second.reminders).toBe(0);
      void first;
    }

    // Every payout was sent, in full, to the right member.
    expect(repo.pays.every((p) => p.status === "SENT")).toBe(true);
    const payoutsIn = repo.cards.filter((c) => c.kind === "PAYOUT_IN");
    expect(payoutsIn).toHaveLength(N);
    expect(payoutsIn.every((c) => c.amount === AMOUNT)).toBe(true);
    expect(repo.circles[0].status).toBe("COMPLETED");

    // u3 recovered: months 3 and 4 were covered and then paid back. u8 is covered from month 6 on, never recovered.
    expect(repo.insts.filter((i) => i.userId === "u3").every((i) => i.status === "PAID")).toBe(true);
    expect(repo.insts.filter((i) => i.userId === "u8" && i.monthIndex >= 6).every((i) => i.status === "COVERED")).toBe(true);

    // Expected ledger, built by hand from the fee table:
    const fees = 160000 + 120000 + 80000; // slots 1–3 fees (8%, 6%, 4% of 20,000)
    const u3Cover = 200000 + 200000; // months 3 and 4, pot share (fee portion excluded)
    const u3LateFees = lateFeeFor({ amount: 226666 }) + lateFeeFor({ amount: 200000 });
    const u8Cover = 5 * 196000; // months 6–10 at −2%
    // 2% + 3% + 4% of 2,000 every month. (Slot 3's 2 leftover piasters sit in its fee portion, not the pot.)
    const subsidy = 10 * 18000;
    expect(sumBy(repo, "FEE_INCOME")).toBe(fees);
    expect(sumBy(repo, "DEFAULT_COVER")).toBe(-(u3Cover + u8Cover));
    expect(sumBy(repo, "RECOVERY")).toBe(u3Cover);
    expect(sumBy(repo, "LATE_FEE")).toBe(u3LateFees);
    expect(sumBy(repo, "DISCOUNT_SUBSIDY")).toBe(-subsidy);
    expect(repo.reserveBalance("c1")).toBe(fees + u3LateFees - u8Cover - subsidy);

    // Scores: on-time members +1 per month (capped at 100); u8 −5 per late month.
    expect(repo.scores.get("u1")).toBe(80);
    expect(repo.scores.get("u8")).toBe(70 + 5 - 25);
    // Reminders went out (2 days before and on the day) for non-auto-charged installments only before payment.
    expect(repo.notes.some((n) => n.kind === "REMINDER")).toBe(true);
    expect(repo.notes.filter((n) => n.kind === "PAYOUT")).toHaveLength(N);
  }, 60_000);
});

describe("tick — details", () => {
  it("reminds 2 days before and on the due date, once each", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo, { method: () => "INSTAPAY" });
    await tick(ctxFor(repo, day(START, -2)));
    await tick(ctxFor(repo, day(START, -2)));
    expect(repo.notes.filter((n) => n.kind === "REMINDER")).toHaveLength(N);
    await tick(ctxFor(repo, START));
    expect(repo.notes.filter((n) => n.kind === "REMINDER")).toHaveLength(2 * N);
  });

  it("marks unpaid installments late the day after the due date and covers them on payout day", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo, { method: () => "INSTAPAY" });
    await tick(ctxFor(repo, START));
    expect(repo.insts.filter((i) => i.status === "LATE")).toHaveLength(0);
    const s = await tick(ctxFor(repo, day(START, 1)));
    expect(s.markedLate).toBe(N);
    const payDay = monthDate(START, 0, 20);
    const s2 = await tick(ctxFor(repo, payDay));
    expect(s2.covered).toBe(N);
    expect(s2.payoutsSent).toBe(1);
    expect(repo.pays.find((p) => p.slot === 1)?.status).toBe("SENT");
  });

  it("payNow recovers a covered installment with a late fee; a second call is a no-op", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo, { method: () => "WALLET" });
    await tick(ctxFor(repo, monthDate(START, 0, 20)));
    const target = repo.insts.find((i) => i.id === "i5-1")!;
    expect(target.status).toBe("COVERED");
    const ctx = ctxFor(repo, monthDate(START, 0, 25));
    expect(await payNow(ctx, "i5-1", "x")).toEqual({ ok: true, outcome: "recovered" });
    expect(await payNow(ctx, "i5-1", "x")).toEqual({ ok: true, outcome: "already_paid" });
    expect(sumBy(repo, "RECOVERY")).toBe(200000);
    expect(sumBy(repo, "LATE_FEE")).toBe(2000);
    expect(await payNow(ctx, "nope", "x")).toEqual({ ok: false, error: "not_found" });
  });

  it("payNow fails cleanly when the provider declines", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo, { method: () => "WALLET" });
    repo.failing.add("u2");
    const r = await payNow(ctxFor(repo, START), "i2-1", "x");
    expect(r).toEqual({ ok: false, error: "mock_declined" });
    expect(repo.insts.find((i) => i.id === "i2-1")?.status).toBe("DUE");
  });

  it("on-time payment adds +1, paying a LATE one charges a late fee instead", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo, { method: () => "FAWRY" });
    const ctx = ctxFor(repo, START);
    await settleInstallment(ctx, repo.insts.find((i) => i.id === "i1-1")!, "x");
    expect(repo.scores.get("u1")).toBe(71);
    await tick(ctxFor(repo, day(START, 1)));
    await settleInstallment(ctxFor(repo, day(START, 3)), (await repo.installment("i2-1"))!, "x");
    expect(repo.scores.get("u2")).toBe(65);
    expect(sumBy(repo, "LATE_FEE")).toBe(2600); // 1% of 2,600 (slot 2 carries a fee)
  });

  it("approves PROCESSING transfers after the review window, keeping the submit date", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo, { method: () => "INSTAPAY" });
    const i = repo.insts.find((x) => x.id === "i4-1")!;
    i.status = "PROCESSING";
    i.paidAt = START;
    await tick(ctxFor(repo, day(START, 1)));
    expect(repo.insts.find((x) => x.id === "i4-1")?.status).toBe("PROCESSING");
    const s = await tick(ctxFor(repo, day(START, 2)));
    expect(s.approved).toBe(1);
    expect(repo.insts.find((x) => x.id === "i4-1")?.status).toBe("PAID");
    expect(repo.scores.get("u4")).toBe(71);
  });

  it("notifies a failed card charge once per day", async () => {
    const repo = new MemoryTickRepo();
    makeCircle(repo);
    repo.failing.add("u1");
    const s = await tick(ctxFor(repo, START));
    await tick(ctxFor(repo, START));
    expect(s.chargeFailed).toBe(1);
    expect(repo.notes.filter((n) => n.kind === "CHARGE_FAILED")).toHaveLength(1);
    expect(await repo.isPaymentFailing("u1")).toBe(true);
  });
});
