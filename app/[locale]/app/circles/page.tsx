import { setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { redirect } from "@/i18n/navigation";
import { db } from "@/lib/db";

/** "المواعيد": open the most relevant circle (active first). */
export default async function CirclesIndex({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const user = (await currentUser())!;
  const ms = await db.membership.findMany({ where: { userId: user.id }, include: { circle: { select: { status: true } } }, orderBy: { createdAt: "asc" } });
  const pick = ms.find((m) => m.circle.status === "ACTIVE") ?? ms[0];
  redirect({ href: pick ? `/app/circles/${pick.circleId}` : "/app", locale });
}
