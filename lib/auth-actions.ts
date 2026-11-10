"use server";

import { headers } from "next/headers";
import { AuthError } from "next-auth";
import { signIn, signOut } from "@/auth";
import { requestOtp } from "@/lib/otp";
import { otpRequestSchema, otpVerifySchema } from "@/lib/validation";

export type OtpRequestState =
  | { ok: true; phone: string; devCode?: string }
  | { ok: false; error: "phone_invalid" | "rate_limited"; retryMin?: number };

export async function requestOtpAction(input: { phone: string; name?: string }): Promise<OtpRequestState> {
  const parsed = otpRequestSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "phone_invalid" };
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const r = await requestOtp(parsed.data.phone, ip);
  if (!r.ok) return { ok: false, error: "rate_limited", retryMin: Math.ceil(r.retryAfterMs / 60_000) };
  return { ok: true, phone: parsed.data.phone, devCode: r.devCode };
}

export async function verifyOtpAction(input: { phone: string; code: string; name?: string }): Promise<{ ok: boolean }> {
  const parsed = otpVerifySchema.safeParse(input);
  if (!parsed.success) return { ok: false };
  try {
    await signIn("phone-otp", { ...parsed.data, redirect: false });
    return { ok: true };
  } catch (e) {
    if (e instanceof AuthError) return { ok: false };
    throw e;
  }
}

export async function logoutAction() {
  await signOut({ redirectTo: "/" });
}
