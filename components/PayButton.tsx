"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { payInstallmentAction } from "@/lib/app-actions";
import { btn } from "@/lib/cx";

export function PayButton({ installmentId, label, variant = "teal" }: { installmentId: string; label: string; variant?: "teal" | "terracotta" }) {
  const t = useTranslations("appX");
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState<"idle" | "ok" | "err">("idle");

  if (state === "ok") {
    return (
      <span role="status" className={btn("outline", "md", "border-teal text-teal")}>
        {t("paidOk")}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-col gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await payInstallmentAction(installmentId);
            setState(r.ok ? "ok" : "err");
            if (r.ok) router.refresh();
          })
        }
        className={btn(variant, "md", "disabled:opacity-70")}
      >
        {pending ? "…" : label}
      </button>
      {state === "err" && (
        <span role="alert" className="text-sm text-terracotta font-semibold">
          {t("payFailed")}
        </span>
      )}
    </span>
  );
}

export function RemindLater({ label, done }: { label: string; done: string }) {
  const [on, setOn] = useState(false);
  return (
    <button type="button" aria-pressed={on} onClick={() => setOn(true)} className={btn("outline", "md")}>
      {on ? done : label}
    </button>
  );
}
