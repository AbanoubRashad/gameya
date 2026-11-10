import { getTranslations } from "next-intl/server";

export async function DemoBanner({ variant = "default" }: { variant?: "default" | "join" }) {
  const t = await getTranslations("common");
  return (
    <div role="note" className="bg-ink text-cream text-center text-[13px] px-4 py-2 leading-relaxed">
      {variant === "join" ? t("demoBannerJoin") : t("demoBanner")}
    </div>
  );
}
