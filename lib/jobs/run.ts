import "server-only";
import { db } from "@/lib/db";
import { MockPaymentProvider } from "@/lib/providers/payment";
import { PrismaTickRepo } from "./prisma-repo";
import { tick } from "./tick";
import { payNow } from "./core";
import { rollFormingCircles } from "@/lib/matching";

/** Wires the job logic to Postgres and the mock payment provider. */
export function jobContext(now = new Date(), actorId: string | null = null) {
  const repo = new PrismaTickRepo(db, actorId);
  const payments = new MockPaymentProvider((userId) => repo.isPaymentFailing(userId));
  return { repo, payments, now };
}

export async function runTick(now = new Date(), actorId: string | null = null) {
  const rolled = await rollFormingCircles(db, now);
  return { ...(await tick(jobContext(now, actorId))), rolledForming: rolled };
}

export async function payInstallmentNow(installmentId: string, circleName: string, actorId: string) {
  return payNow(jobContext(new Date(), actorId), installmentId, circleName);
}
