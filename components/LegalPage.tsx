import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";

/** Privacy and Terms share one tab UI; each tab is its own route. */
export async function LegalPage({ tab }: { tab: "privacy" | "terms" }) {
  const t = await getTranslations("legal");
  const tabs = [
    ["privacy", "/legal/privacy"],
    ["terms", "/legal/terms"],
  ] as const;

  return (
    <div className="pt-14 pb-[72px] flex flex-wrap gap-10 items-start">
      <aside className="flex-[1_1_260px] flex flex-col gap-[10px]">
        <h1 className="mt-0 mb-2 font-display text-5xl">{t("h1")}</h1>
        <div role="tablist" aria-label={t("tabsLabel")} className="flex flex-col gap-2">
          {tabs.map(([id, href]) => {
            const on = id === tab;
            return (
              <Link
                key={id}
                href={href}
                role="tab"
                id={`tab-${id}`}
                aria-selected={on}
                aria-controls="legal-panel"
                className={cx(
                  "h-[52px] px-[18px] flex items-center border-2 border-ink font-bold text-base no-underline",
                  on ? "bg-ink text-cream hover:text-cream" : "bg-cream text-ink hover:bg-sand hover:text-ink",
                )}
              >
                {t(`${id}.title`)}
              </Link>
            );
          })}
        </div>
        <span className="text-[13px] text-muted mt-2">{t("updated")}</span>
      </aside>

      <article
        role="tabpanel"
        id="legal-panel"
        aria-labelledby={`tab-${tab}`}
        className="flex-[999_1_560px] min-w-0 px-5 py-7 sm:px-10 sm:py-9 bg-paper border-2 border-ink flex flex-col gap-[22px]"
      >
        <h2 className="m-0 font-display text-[clamp(34px,5vw,44px)] text-terracotta">{t(`${tab}.title`)}</h2>
        {[1, 2, 3, 4, 5].map((i) => (
          <section key={i} className="flex flex-col gap-2 pb-[18px] border-b border-dashed border-line last:border-0">
            <h3 className="m-0 text-[19px]">{t(`${tab}.s${i}h`)}</h3>
            <p className="m-0 leading-[2]">{t(`${tab}.s${i}p`)}</p>
          </section>
        ))}
      </article>
    </div>
  );
}
