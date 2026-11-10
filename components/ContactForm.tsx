"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { sendContact, type ContactState } from "@/app/[locale]/(marketing)/contact/actions";
import { btn, cx } from "@/lib/cx";

const field = "h-12 border-2 border-ink bg-cream px-[14px] text-[15px] w-full focus:bg-paper";

export function ContactForm({ defaultTopic = "circle", job }: { defaultTopic?: string; job?: string }) {
  const t = useTranslations("contact");
  const e = useTranslations("errors");
  const [state, action, pending] = useActionState<ContactState, FormData>(sendContact, { status: "idle" });
  const fe = state.status === "error" ? (state.fieldErrors ?? {}) : {};
  const err = (k: string) =>
    fe[k] ? (
      <span id={`c-${k}-err`} className="text-sm text-terracotta font-semibold">
        {e.has(fe[k]) ? e(fe[k]) : e("required")}
      </span>
    ) : null;

  if (state.status === "ok") {
    return (
      <div
        role="status"
        className="relative flex-[1_1_480px] min-w-0 p-8 bg-paper border-2 border-ink shadow-[8px_8px_0_#A63F1F] flex flex-col items-center justify-center gap-5 text-center min-h-[420px]"
      >
        <span
          aria-hidden
          className="animate-stamp stamp w-[150px] h-[150px] rounded-full border-4 border-teal text-teal text-[34px] -rotate-12"
        >
          {t("stampSent")}
        </span>
        <p className="m-0 text-lg leading-[1.9]">{t("sent")}</p>
      </div>
    );
  }

  return (
    <form
      action={action}
      noValidate
      className="ruled flex-[1_1_480px] min-w-0 p-5 sm:p-8 bg-paper border-2 border-ink shadow-[8px_8px_0_#A63F1F] flex flex-col gap-[18px]"
    >
      <h2 className="m-0 font-display text-[36px]">{t("formH2")}</h2>
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="c-name" className="font-bold text-sm">{t("name")}</label>
        <input id="c-name" name="name" autoComplete="name" required className={field} aria-invalid={!!fe.name} aria-describedby={fe.name ? "c-name-err" : undefined} />
        {err("name")}
      </div>
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="c-phone" className="font-bold text-sm">{t("phone")}</label>
        <input
          id="c-phone"
          name="phone"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          required
          className={cx(field, "text-end")}
          aria-invalid={!!fe.phone}
          aria-describedby={fe.phone ? "c-phone-err" : undefined}
        />
        {err("phone")}
      </div>
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="c-topic" className="font-bold text-sm">{t("topic")}</label>
        <select id="c-topic" name="topic" defaultValue={defaultTopic} className={field}>
          <option value="circle">{t("topicCircle")}</option>
          <option value="payment">{t("topicPayment")}</option>
          <option value="card">{t("topicCard")}</option>
          <option value="other">{t("topicOther")}</option>
        </select>
      </div>
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="c-msg" className="font-bold text-sm">{t("message")}</label>
        <textarea
          id="c-msg"
          name="message"
          rows={4}
          required
          defaultValue={job ? `${job}\n` : undefined}
          className="border-2 border-ink bg-cream px-[14px] py-3 text-[15px] resize-y w-full focus:bg-paper"
          aria-invalid={!!fe.message}
          aria-describedby={fe.message ? "c-message-err" : undefined}
        />
        {err("message")}
      </div>
      {state.status === "error" && state.error && (
        <p role="alert" className="m-0 px-[14px] py-3 bg-alert border-2 border-terracotta text-sm">
          {state.error === "rate_limited" ? t("rateLimited") : e("p")}
        </p>
      )}
      <button type="submit" disabled={pending} className={btn("terracotta", "lg", "h-[54px] border-ink disabled:opacity-70")}>
        {pending ? t("sending") : t("send")}
      </button>
    </form>
  );
}
