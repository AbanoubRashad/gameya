import { setRequestLocale } from "next-intl/server";
import { DemoBanner } from "@/components/DemoBanner";
import { SiteNav } from "@/components/SiteNav";
import { SiteFooter } from "@/components/SiteFooter";

export default async function MarketingLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  return (
    <div className="bg-cream text-ink overflow-x-clip">
      <DemoBanner />
      <div className="max-w-[1200px] mx-auto px-4 sm:px-8">
        <SiteNav />
        <main id="main">{children}</main>
        <SiteFooter />
      </div>
    </div>
  );
}
