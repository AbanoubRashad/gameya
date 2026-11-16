import { describe, expect, it } from "vitest";
import {
  approxInstallment,
  discountInstallment,
  buildSchedule,
  isEarlyLocked,
  monthDate,
  slotFeePct,
  slotKind,
  splitDown,
  summarize,
} from "@/lib/fees";
import { FEES } from "@/config/fees";

const EGP = 100;
const start = new Date(Date.UTC(2026, 11, 1)); // 1 Dec 2026

function sched(amountEgp: number, n: number, slot: number) {
  return buildSchedule({ amount: amountEgp * EGP, n, slot, startDate: start });
}
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("buildSchedule — required table (n=10, amount=20,000)", () => {
  const rows: Array<[slot: number, pct: number, first: number, rest: number | null, total: number]> = [
    [1, 8, 3600, 2000, 21600],
    [2, 6, 2600, 2000, 21200],
    [5, 0, 2000, 2000, 20000],
    [8, -2, 1960, null, 19600],
    [10, -4, 1920, null, 19200],
  ];

  it.each(rows)("slot %i → %d%%", (slot, pct, first, rest, total) => {
    const s = sched(20000, 10, slot);
    expect(s.feePct).toBeCloseTo(pct, 10);
    expect(s.totalPaid).toBe(total * EGP);
    expect(sum(s.installments.map((i) => i.amount))).toBe(total * EGP);
    for (const ins of s.installments) {
      const expected = ins.monthIndex <= slot || rest === null ? first : rest;
      expect(ins.amount).toBe(expected * EGP);
    }
  });

  it("slot 3 → +4%, 2,266.67 split exactly with the remainder on the last installment", () => {
    const s = sched(20000, 10, 3);
    expect(s.feePct).toBe(4);
    expect(s.feeTotal).toBe(800 * EGP);
    expect(s.installments.slice(0, 3).map((i) => i.amount)).toEqual([226666, 226666, 226666]);
    expect(s.installments.slice(3, 9).every((i) => i.amount === 200000)).toBe(true);
    expect(s.installments[9].amount).toBe(200002);
    expect(s.totalPaid).toBe(20800 * EGP);
    expect(sum(s.installments.map((i) => i.amount))).toBe(20800 * EGP);
    expect(sum(s.installments.map((i) => i.feeAmount))).toBe(800 * EGP);
  });

  it("summarize gives the calculator's numbers", () => {
    const early = summarize(sched(20000, 10, 2), 2);
    expect(early).toMatchObject({ kind: "early", firstInstallment: 260000, restInstallment: 200000, totalPaid: 2120000 });
    const late = summarize(sched(20000, 10, 9), 9);
    expect(late).toMatchObject({ kind: "late", firstInstallment: 194000, restInstallment: 194000, feeTotal: 60000 });
    const lastEarly = summarize(sched(20000, 3, 1), 1);
    expect(lastEarly.kind).toBe("early");
  });
});

describe("n = 6", () => {
  it("has 2 early, 2 middle, 2 late slots", () => {
    expect([1, 2, 3, 4, 5, 6].map((s) => slotKind(6, s))).toEqual(["early", "early", "middle", "middle", "late", "late"]);
    expect([1, 2, 5, 6].map((s) => slotFeePct(6, s))).toEqual([8, 4, -2, -4]);
  });

  it("slot 1 of 6,000 → 1,480 then 1,000", () => {
    const s = sched(6000, 6, 1);
    expect(s.installments.map((i) => i.amount)).toEqual([148000, 100000, 100000, 100000, 100000, 100000]);
    expect(s.totalPaid).toBe(6480 * EGP);
  });

  it("slot 5 of 6,000 → 980 × 6", () => {
    const s = sched(6000, 6, 5);
    expect(s.installments.every((i) => i.amount === 98000)).toBe(true);
    expect(s.totalPaid).toBe(5880 * EGP);
  });

  it("10,000 / 6 leaves piasters for the last installment", () => {
    const s = sched(10000, 6, 3);
    expect(s.installments.slice(0, 5).every((i) => i.amount === 166666)).toBe(true);
    expect(s.installments[5].amount).toBe(166670);
    expect(s.totalPaid).toBe(1000000);
  });
});

describe("n = 12", () => {
  it("has 4 early slots stepping 8 → 4 and 4 late slots stepping 2 → 4", () => {
    const pcts = Array.from({ length: 12 }, (_, i) => slotFeePct(12, i + 1));
    expect(pcts[0]).toBe(8);
    expect(pcts[1]).toBeCloseTo(6.6667, 3);
    expect(pcts[2]).toBeCloseTo(5.3333, 3);
    expect(pcts[3]).toBe(4);
    expect(pcts.slice(4, 8)).toEqual([0, 0, 0, 0]);
    expect(pcts[8]).toBeCloseTo(-2, 10);
    expect(pcts[9]).toBeCloseTo(-2.6667, 3);
    expect(pcts[11]).toBeCloseTo(-4, 10);
  });

  it("slot 2 of 6,000 → fee 400 over 2 installments", () => {
    const s = sched(6000, 12, 2);
    expect(s.feeTotal).toBe(40000);
    expect(s.installments.map((i) => i.amount)).toEqual([70000, 70000, ...Array(10).fill(50000)]);
  });

  it("slot 10 of 50,000 → discount with an exact total", () => {
    const s = sched(50000, 12, 10);
    expect(s.totalPaid).toBe(Math.round(5000000 * (1 - 0.026666666666666666)));
    expect(sum(s.installments.map((i) => i.amount))).toBe(s.totalPaid);
  });
});

describe("dates", () => {
  it("installments are due on the 1st, payout on the payout day of the slot month", () => {
    const s = buildSchedule({ amount: 2000000, n: 10, slot: 7, startDate: new Date(Date.UTC(2026, 7, 15)) });
    expect(s.installments[0].dueDate.toISOString()).toBe("2026-08-01T00:00:00.000Z");
    expect(s.installments[9].dueDate.toISOString()).toBe("2027-05-01T00:00:00.000Z");
    expect(s.payoutDate.toISOString()).toBe(`2027-02-${String(FEES.payoutDay).padStart(2, "0")}T00:00:00.000Z`);
  });

  it("monthDate rolls the year", () => {
    expect(monthDate(new Date(Date.UTC(2026, 10, 30)), 2).toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
});

describe("invariants", () => {
  const amounts = FEES.amounts.map((a) => a * EGP).concat([123457, 999999]);
  for (const n of [6, 10, 12, 7, 2]) {
    for (const amount of amounts) {
      it(`n=${n} amount=${amount}: exact totals, no negatives, monotonic fee`, () => {
        let prevPct = Infinity;
        for (let slot = 1; slot <= n; slot++) {
          const s = buildSchedule({ amount, n, slot, startDate: start });
          expect(s.installments).toHaveLength(n);
          expect(sum(s.installments.map((i) => i.amount))).toBe(s.totalPaid);
          expect(s.installments.every((i) => Number.isInteger(i.amount) && i.amount > 0 && i.feeAmount >= 0)).toBe(true);
          expect(sum(s.installments.map((i) => i.feeAmount))).toBe(s.kind === "early" ? s.feeTotal : 0);
          expect(s.feeTotal).toBeGreaterThanOrEqual(0);
          if (s.kind === "early") expect(s.totalPaid).toBe(amount + s.feeTotal);
          else expect(s.totalPaid).toBe(amount - s.feeTotal);
          expect(s.feePct).toBeLessThanOrEqual(prevPct + 1e-9);
          prevPct = s.feePct;
        }
      });
    }
  }

  it("rejects bad input", () => {
    expect(() => buildSchedule({ amount: 0, n: 10, slot: 1, startDate: start })).toThrow(RangeError);
    expect(() => buildSchedule({ amount: 1.5, n: 10, slot: 1, startDate: start })).toThrow(RangeError);
    expect(() => buildSchedule({ amount: 100, n: 10, slot: 11, startDate: start })).toThrow(RangeError);
    expect(() => buildSchedule({ amount: 100, n: 1, slot: 1, startDate: start })).toThrow(RangeError);
    expect(() => slotFeePct(10, 0)).toThrow(RangeError);
  });
});

describe("helpers", () => {
  it("splitDown", () => {
    expect(splitDown(10, 3)).toEqual([3, 3, 4]);
    expect(splitDown(9, 3)).toEqual([3, 3, 3]);
  });
  it("approxInstallment", () => {
    expect(approxInstallment(2000000, 10)).toBe(200000);
    expect(approxInstallment(1000000, 6)).toBe(166666);
  });
  it("isEarlyLocked", () => {
    expect(isEarlyLocked(1)).toBe(true);
    expect(isEarlyLocked(2)).toBe(true);
    expect(isEarlyLocked(3)).toBe(false);
  });
  it("custom config", () => {
    expect(slotFeePct(10, 1, { ...FEES, earlyMaxPct: 10 } as unknown as typeof FEES)).toBe(10);
  });
  it("discountInstallment takes a flat discount off the pot share only", () => {
    expect(discountInstallment(200000, 0, 10000)).toEqual({ amount: 190000, applied: 10000 });
    // early slot: 2,600 with a 600 fee portion; the fee is never discounted
    expect(discountInstallment(260000, 60000, 10000)).toEqual({ amount: 250000, applied: 10000 });
    expect(discountInstallment(5000, 0, 10000)).toEqual({ amount: 0, applied: 5000 });
    expect(discountInstallment(60000, 60000, 10000)).toEqual({ amount: 60000, applied: 0 });
    expect(discountInstallment(200000, 0, -5)).toEqual({ amount: 200000, applied: 0 });
  });
});
