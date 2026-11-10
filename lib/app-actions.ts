"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { payInstallmentNow } from "@/lib/jobs/run";
import { profileSchema } from "@/lib/validation";

/** "ادفع دلوقتي" — only for the caller's own installment. */
export async function payInstallmentAction(installmentId: string): Promise<{ ok: boolean; error?: string }> {
  const user = await currentUser();
  if (!user) return { ok: false, error: "unauthorized" };
  const id = z.string().cuid().safeParse(installmentId);
  if (!id.success) return { ok: false, error: "invalid" };
  const inst = await db.installment.findUnique({
    where: { id: id.data },
    include: { membership: { select: { userId: true, circle: { select: { name: true } } } } },
  });
  if (!inst || inst.membership.userId !== user.id) return { ok: false, error: "not_found" };
  const r = await payInstallmentNow(inst.id, inst.membership.circle.name ?? "جمعية", user.id);
  revalidatePath("/[locale]/app", "layout");
  return { ok: r.ok, error: r.error };
}

export async function updateProfileAction(_prev: { ok: boolean; error?: string } | null, form: FormData) {
  const user = await currentUser();
  if (!user) return { ok: false, error: "unauthorized" };
  const parsed = profileSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "invalid" };
  const { name, governorate, area, line } = parsed.data;
  await db.user.update({ where: { id: user.id }, data: { name } });
  if (governorate || area || line) {
    await db.address.upsert({
      where: { userId: user.id },
      update: { governorate, area, line },
      create: { userId: user.id, governorate, area, line },
    });
  }
  await db.auditLog.create({ data: { actorId: user.id, action: "profile.updated", entity: "User", entityId: user.id } });
  revalidatePath("/[locale]/app", "layout");
  return { ok: true };
}
