// Checks the referral reward end to end against the dev database, then rolls its own data back.
// Run: pnpm tsx scripts/check-referral.ts   (after pnpm db:seed)
import { PrismaClient } from "@prisma/client";
import { joinCircle } from "../lib/matching";
import { FEES } from "../config/fees";

const db = new PrismaClient();
const discount = FEES.referralDiscount * 100;

async function main() {
  const owner = await db.user.findUniqueOrThrow({ where: { phone: "+201000000002" } }); // مريم
  const before = await db.installment.findFirstOrThrow({
    where: { status: "DUE", membership: { userId: owner.id } },
    orderBy: [{ dueDate: "asc" }, { amount: "desc" }],
  });
  const friend = await db.user.create({
    data: { phone: "+201099990001", name: "صاحب مريم", kyc: { create: { frontUploaded: true, backUploaded: true } }, credit: { create: {} } },
  });
  try {
    const r = await joinCircle(db, { userId: friend.id, amountEgp: 10000, n: 10, slot: 5, pay: "INSTAPAY", referralCode: "maryam" });
    const first = await db.installment.findFirstOrThrow({ where: { membershipId: r.membershipId, monthIndex: 1 } });
    const second = await db.installment.findFirstOrThrow({ where: { membershipId: r.membershipId, monthIndex: 2 } });
    const after = await db.installment.findUniqueOrThrow({ where: { id: before.id } });
    const ref = await db.referral.findUniqueOrThrow({ where: { code: "MARYAM" } });
    const note = await db.notification.findFirst({ where: { userId: owner.id, kind: "REFERRAL" } });

    const checks: Array<[string, boolean]> = [
      ["new member's first installment is discounted", first.amount === 100000 - discount],
      ["their other installments are untouched", second.amount === 100000],
      ["the inviter's next installment is discounted", after.amount === before.amount - discount],
      ["the referral is marked used with the amount", ref.usedById === friend.id && ref.discountApplied === discount],
      ["the inviter is told in their feed", !!note],
    ];

    // A second friend cannot reuse the same code.
    const friend2 = await db.user.create({ data: { phone: "+201099990002", name: "صاحب تاني", credit: { create: {} } } });
    const r2 = await joinCircle(db, { userId: friend2.id, amountEgp: 10000, n: 10, slot: 6, pay: "INSTAPAY", referralCode: "MARYAM" });
    const first2 = await db.installment.findFirstOrThrow({ where: { membershipId: r2.membershipId, monthIndex: 1 } });
    checks.push(["a used code gives no second discount", first2.amount === 100000]);

    for (const [label, ok] of checks) console.log(ok ? "ok  " : "FAIL", label);
    if (checks.some(([, ok]) => !ok)) process.exitCode = 1;
  } finally {
    // Clean up everything this script created and restore the inviter's installment.
    const mine = await db.user.findMany({ where: { phone: { in: ["+201099990001", "+201099990002"] } }, include: { memberships: true } });
    const circleIds = [...new Set(mine.flatMap((u) => u.memberships.map((m) => m.circleId)))];
    await db.slot.updateMany({ where: { membership: { userId: { in: mine.map((u) => u.id) } } }, data: { memberId: null } });
    await db.referral.updateMany({ where: { code: "MARYAM" }, data: { usedById: null, discountApplied: 0 } });
    await db.user.deleteMany({ where: { id: { in: mine.map((u) => u.id) } } });
    for (const id of circleIds) {
      if ((await db.membership.count({ where: { circleId: id } })) === 0) await db.circle.delete({ where: { id } });
    }
    await db.installment.update({ where: { id: before.id }, data: { amount: before.amount } });
    await db.notification.deleteMany({ where: { userId: owner.id, kind: "REFERRAL" } });
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
