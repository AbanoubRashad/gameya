"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { runTick } from "@/lib/jobs/run";

async function requireAdmin() {
  const u = await currentUser();
  if (!u) throw new Error("unauthorized");
  const row = await db.user.findUnique({ where: { id: u.id }, select: { role: true } });
  if (row?.role !== "ADMIN") throw new Error("forbidden");
  return u;
}

export type CronState = { ok: boolean; summary?: Record<string, number>; at?: string; error?: string } | null;

/** "Run cron now" — optionally as of another date, to demo reminders, defaults and payouts. */
export async function runCronAction(_prev: CronState, form: FormData): Promise<CronState> {
  const admin = await requireAdmin();
  const raw = String(form.get("date") ?? "");
  const parsed = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).safeParse(raw);
  const at = parsed.success ? new Date(`${parsed.data}T09:00:00Z`) : new Date();
  try {
    const summary = await runTick(at, admin.id);
    revalidatePath("/[locale]", "layout");
    return { ok: true, summary, at: at.toISOString().slice(0, 10) };
  } catch (e) {
    console.error(e);
    return { ok: false, error: "failed" };
  }
}

export async function toggleFailureAction(form: FormData) {
  const admin = await requireAdmin();
  const userId = z.string().cuid().parse(form.get("userId"));
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { forcePaymentFailure: true } });
  await db.user.update({ where: { id: userId }, data: { forcePaymentFailure: !u.forcePaymentFailure } });
  await db.auditLog.create({
    data: { actorId: admin.id, action: "admin.force_failure", entity: "User", entityId: userId, meta: { on: !u.forcePaymentFailure } },
  });
  revalidatePath("/[locale]/admin", "page");
}
