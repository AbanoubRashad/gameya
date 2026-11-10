"use server";

import { revalidatePath } from "next/cache";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { FEES } from "@/config/fees";
import { isEarlyLocked } from "@/lib/fees";
import { joinCircle, JoinError } from "@/lib/matching";
import { addressSchema, confirmJoinSchema, kycUploadSchema } from "@/lib/validation";

export interface KycState {
  front: boolean;
  back: boolean;
  extra: boolean;
  score: number;
  unlocked: boolean;
}

async function kycState(userId: string): Promise<KycState> {
  const [kyc, credit] = await Promise.all([db.kycStatus.findUnique({ where: { userId } }), db.creditProfile.findUnique({ where: { userId } })]);
  return {
    front: !!kyc?.frontUploaded,
    back: !!kyc?.backUploaded,
    extra: !!kyc?.extraDocUploaded,
    score: credit?.score ?? 70,
    unlocked: !!credit?.earlySlotsUnlocked,
  };
}

/**
 * Mock ID upload. The browser has already validated the file's type and size and thrown it away.
 * Only a boolean flag is stored — never the image.
 */
export async function markKycUpload(input: { kind: "front" | "back" | "extra" }): Promise<{ ok: boolean; kyc?: KycState }> {
  const user = await currentUser();
  if (!user) return { ok: false };
  const parsed = kycUploadSchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  const field = { front: "frontUploaded", back: "backUploaded", extra: "extraDocUploaded" }[parsed.data.kind] as
    | "frontUploaded"
    | "backUploaded"
    | "extraDocUploaded";
  await db.kycStatus.upsert({ where: { userId: user.id }, update: { [field]: true }, create: { userId: user.id, [field]: true } });
  const credit = await db.creditProfile.upsert({ where: { userId: user.id }, update: {}, create: { userId: user.id } });
  if (parsed.data.kind === "extra" && credit.score >= FEES.earlyUnlockScore) {
    await db.creditProfile.update({ where: { userId: user.id }, data: { earlySlotsUnlocked: true } });
  }
  await db.auditLog.create({ data: { actorId: user.id, action: "kyc.flag", entity: "KycStatus", entityId: user.id, meta: { kind: parsed.data.kind } } });
  return { ok: true, kyc: await kycState(user.id) };
}

export async function saveJoinDraft(input: { address: { governorate: string; area: string; line: string }; agree: boolean }) {
  const user = await currentUser();
  if (!user) return { ok: false };
  const address = addressSchema.partial().safeParse(input.address);
  if (!address.success) return { ok: false };
  await db.joinDraft.upsert({
    where: { userId: user.id },
    update: { data: { address: address.data, agree: !!input.agree } },
    create: { userId: user.id, data: { address: address.data, agree: !!input.agree } },
  });
  return { ok: true };
}

export type ConfirmResult =
  | { ok: true; membershipId: string; circleId: string; firstDue: string }
  | { ok: false; error: "unauthorized" | "invalid" | "kyc_missing" | "slot_locked" | "slot_taken" | "amount_over_limit" | "generic"; max?: number };

export async function confirmJoinAction(raw: unknown): Promise<ConfirmResult> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "unauthorized" };
  const parsed = confirmJoinSchema.safeParse(raw);
  if (!parsed.success || parsed.data.slot > parsed.data.n) return { ok: false, error: "invalid" };
  const { amount, n, slot, pay, address, referralCode } = parsed.data;

  const [kyc, credit] = await Promise.all([db.kycStatus.findUnique({ where: { userId: user.id } }), db.creditProfile.findUnique({ where: { userId: user.id } })]);
  if (!kyc?.frontUploaded || !kyc?.backUploaded) return { ok: false, error: "kyc_missing" };
  if (isEarlyLocked(slot) && !credit?.earlySlotsUnlocked) return { ok: false, error: "slot_locked" };
  const max = credit?.maxPayout ?? 5_000_000;
  if (amount * 100 > max) return { ok: false, error: "amount_over_limit", max };

  try {
    await db.address.upsert({ where: { userId: user.id }, update: address, create: { userId: user.id, ...address } });
    const r = await joinCircle(db, { userId: user.id, amountEgp: amount, n, slot, pay, referralCode });
    await db.joinDraft.deleteMany({ where: { userId: user.id } });
    revalidatePath("/[locale]/app", "layout");
    return { ok: true, membershipId: r.membershipId, circleId: r.circleId, firstDue: r.firstDue.toISOString() };
  } catch (e) {
    if (e instanceof JoinError && e.code === "slot_taken") return { ok: false, error: "slot_taken" };
    // Serialization conflicts surface as P2034 — the slot was claimed concurrently.
    if (e && typeof e === "object" && "code" in e && (e as { code: string }).code === "P2034") return { ok: false, error: "slot_taken" };
    console.error(e);
    return { ok: false, error: "generic" };
  }
}
