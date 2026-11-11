import { getTranslations } from "next-intl/server";
import { DemoBanner } from "@/components/DemoBanner";
import { StatusPage } from "@/components/StatusPage";
import { Link } from "@/i18n/navigation";

export default async function NotFound() {
  const t = await getTranslations("errors");
  const c = await getTranslations("common");
  return (
    <div className="min-h-screen bg-cream text-ink">
      <DemoBanner />
      <div className="max-w-[1200px] mx-auto px-4 sm:px-8">
        <header className="py-5 border-b-2 border-ink">
          <Link href="/" className="font-display text-4xl text-terracotta no-underline">
            {c("brand")}
          </Link>
        </header>
        <main id="main">
          <StatusPage code="٤٠٤" title={t("notFoundH")} body={t("notFoundP")} cta={t("home")} image="/images/stairs.webp" />
        </main>
      </div>
    </div>
  );
}
