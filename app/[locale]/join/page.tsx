import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { DemoBanner } from "@/components/DemoBanner";
import { JoinWizard, type WizardProps } from "@/components/JoinWizard";
import { db } from "@/lib/db";
import { monthDate } from "@/lib/fees";
import { takenSlots } from "@/lib/matching";
import { SITE_URL } from "@/lib/seo";
import { joinChoicesSchema } from "@/lib/validation";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return { title: t("join"), description: t("description") };
}

export const dynamic = "force-dynamic";

type SP = Record<string, string | string[] | undefined>;

export default async function JoinPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<SP> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const one = (k: string) => (Array.isArray(sp[k]) ? sp[k]![0] : sp[k]);
  const parsed = joinChoicesSchema.safeParse({ amount: one("amount"), n: one("n"), slot: one("slot"), pay: one("pay") });
  const choices = parsed.success ? parsed.data : joinChoicesSchema.parse({});
  const step = Math.min(7, Math.max(1, Number(one("step")) || 1));
  const ref = one("ref")?.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32);

  const session = await currentUser();
  let user: WizardProps["user"] = null;
  if (session) {
    const u = await db.user.findUnique({
      where: { id: session.id },
      include: { kyc: true, credit: true, address: true, joinDraft: true, referrals: { take: 1 } },
    });
    if (u) {
      let code = u.referrals[0]?.code;
      if (!code) {
        code = (u.phone.slice(-4) + u.id.slice(-4)).toUpperCase();
        await db.referral.upsert({ where: { code }, update: {}, create: { code, ownerId: u.id } });
      }
      const draft = (u.joinDraft?.data ?? {}) as { address?: Partial<Record<"governorate" | "area" | "line", string>>; agree?: boolean };
      user = {
        name: u.name,
        kyc: {
          front: !!u.kyc?.frontUploaded,
          back: !!u.kyc?.backUploaded,
          extra: !!u.kyc?.extraDocUploaded,
          score: u.credit?.score ?? 70,
          unlocked: !!u.credit?.earlySlotsUnlocked,
        },
        maxPayout: u.credit?.maxPayout ?? 5_000_000,
        address: {
          governorate: draft.address?.governorate ?? u.address?.governorate ?? "",
          area: draft.address?.area ?? u.address?.area ?? "",
          line: draft.address?.line ?? u.address?.line ?? "",
        },
        agree: !!draft.agree,
        referralLink: `${new URL(SITE_URL).host}/r/${code}`,
      };
    }
  }

  const taken = await takenSlots(db, choices.amount, choices.n, session?.id);

  return (
    <div className="min-h-screen bg-cream text-ink">
      <DemoBanner variant="join" />
      <JoinWizard
        initial={{ ...choices, step }}
        startISO={monthDate(new Date(), 1).toISOString()}
        taken={taken}
        user={user}
        referralCode={ref}
      />
    </div>
  );
}
