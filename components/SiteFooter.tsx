import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { MARKETING_LINKS } from "./SiteNav";

export async function SiteFooter() {
  const t = await getTranslations("nav");
  const f = await getTranslations("footer");
  const c = await getTranslations("common");
  return (
    <footer className="pt-7 pb-10 border-t-2 border-ink flex flex-wrap justify-between gap-6 text-sm">
      <div className="flex flex-col gap-2">
        <span className="font-display text-[30px] text-terracotta">{c("brand")}</span>
        <span>{f("credit")}</span>
      </div>
      <nav aria-label={f("links")} className="flex flex-wrap gap-x-[18px]">
        {MARKETING_LINKS.map(([href, key]) => (
          <Link key={href} href={href} className="min-h-11 inline-flex items-center">
            {t(key)}
          </Link>
        ))}
      </nav>
      <div className="flex gap-[18px]">
        <Link href="/legal/privacy" className="min-h-11 inline-flex items-center">
          {t("privacy")}
        </Link>
        <Link href="/legal/terms" className="min-h-11 inline-flex items-center">
          {t("terms")}
        </Link>
      </div>
    </footer>
  );
}
