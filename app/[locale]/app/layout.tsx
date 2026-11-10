import { getTranslations, setRequestLocale } from "next-intl/server";
import { currentUser } from "@/auth";
import { redirect, Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { DemoBanner } from "@/components/DemoBanner";
import { AppNavLink } from "@/components/NavLink";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { btn } from "@/lib/cx";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const session = await currentUser();
  if (!session) redirect({ href: "/login?next=/app", locale });
  const user = await db.user.findUnique({ where: { id: session!.id }, select: { name: true, role: true } });
  if (!user) redirect({ href: "/login?next=/app", locale });
  const t = await getTranslations("app");
  const c = await getTranslations("common");

  return (
    <div className="min-h-screen bg-cream text-ink">
      <DemoBanner />
      <header className="border-b-2 border-ink bg-cream">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="font-display text-4xl leading-none text-terracotta no-underline">
            {c("brand")}
          </Link>
          <nav aria-label={t("navLabel")} className="order-3 md:order-none w-full md:w-auto flex flex-wrap gap-[6px] text-[15px] font-semibold">
            <AppNavLink href="/app" exact>
              {t("myCircles")}
            </AppNavLink>
            <AppNavLink href="/app/circles">{t("schedule")}</AppNavLink>
            <AppNavLink href="/app/card">{t("card")}</AppNavLink>
            {user!.role === "ADMIN" && <AppNavLink href="/admin">{t("admin")}</AppNavLink>}
          </nav>
          <div className="flex items-center gap-3">
            <LocaleSwitch className="hidden sm:inline-flex" />
            <Link href="/join" className={btn("terracotta", "sm", "hidden sm:inline-flex")}>
              {t("join")}
            </Link>
            <Link
              href="/app/profile"
              aria-label={t("account", { name: user!.name })}
              className="w-11 h-11 rounded-full bg-mustard border-2 border-ink font-display text-[22px] flex items-center justify-center no-underline text-ink hover:text-ink hover:-rotate-6 transition-transform"
            >
              {user!.name.charAt(0)}
            </Link>
          </div>
        </div>
      </header>
      <main id="main" className="max-w-[1240px] mx-auto px-4 sm:px-8 pt-8 sm:pt-10 pb-16 flex flex-col gap-10">
        {children}
      </main>
    </div>
  );
}
