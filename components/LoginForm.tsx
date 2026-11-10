"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { requestOtpAction, verifyOtpAction } from "@/lib/auth-actions";
import { btn, cx } from "@/lib/cx";

const field = "h-12 border-2 border-ink bg-cream px-[14px] text-[15px] w-full focus:bg-paper";

/**
 * Phone + OTP login. Used on /login and inline at step 5 of the join wizard.
 * In dev the code is returned by the mock SMS provider and shown in a toast.
 */
export function LoginForm({ next, onDone, compact = false }: { next?: string; onDone?: () => void; compact?: boolean }) {
  const t = useTranslations("login");
  const router = useRouter();
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function send(p = phone) {
    setError(null);
    start(async () => {
      const r = await requestOtpAction({ phone: p, name: name || undefined });
      if (!r.ok) {
        setError(r.error === "rate_limited" ? t("errRate", { min: r.retryMin ?? 10 }) : t("errPhone"));
        return;
      }
      setSentTo(r.phone);
      setDevCode(r.devCode);
    });
  }

  function verify(c = code) {
    if (!sentTo) return;
    setError(null);
    start(async () => {
      const r = await verifyOtpAction({ phone: sentTo, code: c, name: name || undefined });
      if (!r.ok) {
        setError(t("errCode"));
        return;
      }
      if (onDone) onDone();
      if (next) router.push(next);
      router.refresh();
    });
  }

  return (
    <div className={cx("flex flex-col gap-4", compact ? "" : "w-full")}>
      {!sentTo ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          <div className="flex flex-col gap-[6px]">
            <label htmlFor="l-phone" className="font-bold text-sm">{t("phone")}</label>
            <input
              id="l-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              inputMode="tel"
              autoComplete="tel"
              dir="ltr"
              placeholder={t("phonePh")}
              className={cx(field, "text-end")}
              aria-invalid={!!error}
              aria-describedby={error ? "l-err" : undefined}
              required
            />
          </div>
          <div className="flex flex-col gap-[6px]">
            <label htmlFor="l-name" className="font-bold text-sm">{t("name")}</label>
            <input id="l-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={pending} className={btn("terracotta", "md", "disabled:opacity-70")}>
              {pending ? "…" : t("sendCode")}
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => {
                setPhone("01000000001");
                send("01000000001");
              }}
              className={btn("outline", "md")}
            >
              {t("demoUser")}
            </button>
          </div>
        </form>
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <div className="flex flex-col gap-[6px]">
            <label htmlFor="l-code" className="font-bold text-sm">
              {t("code")} <span dir="ltr" className="text-muted font-normal">({sentTo})</span>
            </label>
            <input
              id="l-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              dir="ltr"
              className={cx(field, "text-center tracking-[0.5em] font-bold text-xl")}
              aria-invalid={!!error}
              aria-describedby={error ? "l-err" : undefined}
              autoFocus
              required
            />
          </div>
          <div className="flex flex-wrap gap-3 items-center">
            <button type="submit" disabled={pending || code.length !== 6} className={btn("teal", "md", "disabled:opacity-60")}>
              {pending ? "…" : t("verify")}
            </button>
            <button type="button" onClick={() => { setSentTo(null); setCode(""); setDevCode(undefined); }} className="font-bold min-h-11 bg-transparent border-0 text-terracotta underline">
              {t("change")}
            </button>
          </div>
        </form>
      )}
      {error && (
        <p id="l-err" role="alert" className="m-0 px-[14px] py-3 bg-alert border-2 border-terracotta text-sm">
          {error}
        </p>
      )}
      {devCode && sentTo && (
        <div role="status" className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-4 z-50 bg-ink text-cream border-2 border-mustard px-5 py-4 shadow-[6px_6px_0_#E3A72F] flex items-center gap-4 max-w-sm">
          <div className="flex flex-col gap-1">
            <strong className="text-mustard" dir="auto">{t("devToast", { code: devCode })}</strong>
            <span className="text-xs text-cream/80">{t("devHint")}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setCode(devCode);
              verify(devCode);
            }}
            className="h-11 px-4 rounded-full bg-mustard text-ink font-bold border-2 border-cream shrink-0"
          >
            {t("verify")}
          </button>
        </div>
      )}
    </div>
  );
}
