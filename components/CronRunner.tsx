"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { runCronAction, type CronState } from "@/lib/admin-actions";
import { btn } from "@/lib/cx";

export function CronRunner({ today }: { today: string }) {
  const t = useTranslations("admin");
  const [state, action, pending] = useActionState<CronState, FormData>(runCronAction, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3">
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="cron-date" className="font-bold text-sm">
          {t("runAt")}
        </label>
        <input id="cron-date" name="date" type="date" defaultValue={today} className="h-12 border-2 border-ink bg-cream px-3" />
      </div>
      <button type="submit" disabled={pending} className={btn("teal", "md", "disabled:opacity-70")}>
        {pending ? "…" : t("runCron")}
      </button>
      {state?.ok && state.summary && (
        <p role="status" className="m-0 basis-full text-sm font-mono bg-paper border-2 border-dashed border-teal p-3" dir="ltr">
          {state.at}:{" "}
          {Object.entries(state.summary)
            .map(([k, v]) => `${k}=${v}`)
            .join(" · ")}
        </p>
      )}
      {state && !state.ok && (
        <p role="alert" className="m-0 basis-full text-sm text-terracotta">
          {state.error}
        </p>
      )}
    </form>
  );
}
