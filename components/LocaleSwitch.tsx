"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cx } from "@/lib/cx";

function Inner({ className }: { className?: string }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const search = useSearchParams();
  const other = locale === "ar" ? "en" : "ar";
  const qs = search.toString();
  return (
    <Link
      href={qs ? `${pathname}?${qs}` : pathname}
      locale={other}
      aria-label={t("langSwitchLabel")}
      hrefLang={other}
      className={cx(
        "h-11 min-w-11 px-3 rounded-full border-2 border-ink bg-transparent font-bold text-ink no-underline inline-flex items-center justify-center hover:bg-ink/5 hover:text-ink",
        className,
      )}
    >
      {t("langSwitch")}
    </Link>
  );
}

export function LocaleSwitch(props: { className?: string }) {
  return (
    <Suspense fallback={<span className="inline-block h-11 min-w-11" />}>
      <Inner {...props} />
    </Suspense>
  );
}
