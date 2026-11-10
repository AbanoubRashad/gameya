import { redirect } from "@/i18n/navigation";

/** Referral link: gameya.app/r/CODE → the join wizard with the code attached. */
export default async function ReferralPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { locale, code } = await params;
  const clean = code.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 32);
  redirect({ href: `/join?ref=${clean}`, locale });
}
