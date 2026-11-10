import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { btn } from "@/lib/cx";
import { NavLink } from "./NavLink";
import { LocaleSwitch } from "./LocaleSwitch";

export const MARKETING_LINKS = [
  ["/how-it-works", "how"],
  ["/about", "about"],
  ["/card", "card"],
  ["/careers", "careers"],
  ["/blog", "blog"],
  ["/contact", "contact"],
] as const;

export async function SiteNav() {
  const t = await getTranslations("nav");
  const c = await getTranslations("common");
  return (
    <nav aria-label={t("label")} className="relative flex flex-wrap items-center justify-between gap-4 py-[22px] border-b-2 border-ink">
      <Link href="/" className="font-display text-[40px] leading-none text-terracotta no-underline">
        {c("brand")}
      </Link>

      <ul className="hidden lg:flex flex-wrap gap-[22px] text-[15px] font-semibold list-none m-0 p-0">
        {MARKETING_LINKS.map(([href, key]) => (
          <li key={href}>
            <NavLink href={href}>{t(key)}</NavLink>
          </li>
        ))}
      </ul>

      <div className="flex items-center gap-3">
        <LocaleSwitch className="hidden sm:inline-flex" />
        <Link href="/join" className={btn("teal", "md", "font-semibold h-[46px]")}>
          {c("cta")}
        </Link>
        <details className="lg:hidden group">
          <summary
            aria-label={c("menu")}
            className="h-11 w-11 rounded-full border-2 border-ink flex flex-col items-center justify-center gap-[5px] list-none"
          >
            <span aria-hidden className="block w-5 h-[2px] bg-ink transition group-open:translate-y-[7px] group-open:rotate-45" />
            <span aria-hidden className="block w-5 h-[2px] bg-ink transition group-open:opacity-0" />
            <span aria-hidden className="block w-5 h-[2px] bg-ink transition group-open:-translate-y-[7px] group-open:-rotate-45" />
          </summary>
          <div className="absolute inset-x-0 top-full z-40 bg-paper border-2 border-ink shadow-[8px_8px_0_#1F5B5B] p-4 -mt-[2px]">
            <ul className="flex flex-col list-none m-0 p-0 text-[17px] font-semibold">
              {MARKETING_LINKS.map(([href, key]) => (
                <li key={href} className="border-b border-dashed border-line last:border-0">
                  <NavLink href={href} className="w-full py-2">
                    {t(key)}
                  </NavLink>
                </li>
              ))}
            </ul>
            <LocaleSwitch className="sm:hidden mt-3" />
          </div>
        </details>
      </div>
    </nav>
  );
}
