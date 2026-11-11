"use client";

import { useEffect } from "react";
import { useTranslations } from "next-intl";
import { StatusPage } from "@/components/StatusPage";
import { btn } from "@/lib/cx";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations("errors");
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="max-w-[1200px] mx-auto px-4 sm:px-8">
      <StatusPage
        title={t("h")}
        body={t("p")}
        image="/images/basket.webp"
        action={
          <button type="button" onClick={reset} className={btn("terracotta", "lg")}>
            {t("retry")}
          </button>
        }
      />
    </div>
  );
}
