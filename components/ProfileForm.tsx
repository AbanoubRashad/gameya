"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { updateProfileAction } from "@/lib/app-actions";
import { btn } from "@/lib/cx";

const field = "h-12 border-2 border-ink bg-cream px-3 text-[15px] w-full focus:bg-paper";

export function ProfileForm({ name, phone, address }: { name: string; phone: string; address: { governorate: string; area: string; line: string } }) {
  const t = useTranslations("profile");
  const j = useTranslations("join");
  const c = useTranslations("common");
  const [state, action, pending] = useActionState(updateProfileAction, null);
  return (
    <form action={action} className="ruled p-5 sm:p-7 bg-paper border-2 border-ink shadow-[8px_8px_0_#A63F1F] flex flex-col gap-4">
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="p-name" className="font-bold text-sm">{t("name")}</label>
        <input id="p-name" name="name" defaultValue={name} autoComplete="name" required className={field} />
      </div>
      <div className="flex flex-col gap-[6px]">
        <label htmlFor="p-phone" className="font-bold text-sm">{t("phone")}</label>
        <input id="p-phone" value={phone} readOnly dir="ltr" className={`${field} text-end opacity-80`} />
      </div>
      <fieldset className="border-0 p-0 m-0 flex flex-col gap-3">
        <legend className="font-bold text-sm mb-2">{t("address")}</legend>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(min(180px,100%),1fr))] gap-3">
          <input aria-label={j("gov")} name="governorate" defaultValue={address.governorate} placeholder={j("gov")} className={field} />
          <input aria-label={j("area")} name="area" defaultValue={address.area} placeholder={j("area")} className={field} />
        </div>
        <input aria-label={j("addr")} name="line" defaultValue={address.line} placeholder={j("addrPh")} className={field} />
      </fieldset>
      <div className="flex items-center gap-4">
        <button type="submit" disabled={pending} className={btn("terracotta", "md", "disabled:opacity-70")}>
          {c("save")}
        </button>
        {state?.ok && (
          <span role="status" className="text-teal font-bold">
            {t("saved")}
          </span>
        )}
      </div>
    </form>
  );
}
