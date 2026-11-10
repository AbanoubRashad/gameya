import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import { db } from "@/lib/db";
import { rateLimiter } from "@/lib/ratelimit";
import { sms, showOtpInUi } from "@/lib/providers/sms";

const TTL_MS = 5 * 60_000;
const MAX_ATTEMPTS = 5;

function hash(phone: string, code: string) {
  return createHmac("sha256", process.env.AUTH_SECRET ?? "dev").update(`${phone}:${code}`).digest("hex");
}

export type OtpRequestResult =
  | { ok: true; devCode?: string }
  | { ok: false; error: "rate_limited"; retryAfterMs: number };

export async function requestOtp(phone: string, ip = "unknown"): Promise<OtpRequestResult> {
  // Production: 3 codes / 10 min per phone, 10 / hour per IP. Dev and tests log in far more often.
  const dev = process.env.NODE_ENV !== "production";
  const perPhone = await rateLimiter.limit(`otp:phone:${phone}`, dev ? 50 : 3, 10 * 60_000);
  const perIp = await rateLimiter.limit(`otp:ip:${ip}`, dev ? 500 : 10, 60 * 60_000);
  if (!perPhone.ok || !perIp.ok) {
    return { ok: false, error: "rate_limited", retryAfterMs: Math.max(perPhone.retryAfterMs, perIp.retryAfterMs) };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await db.otpCode.create({ data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + TTL_MS) } });
  await sms.sendOtp(phone, code);
  return { ok: true, devCode: showOtpInUi() ? code : undefined };
}

/** Consumes the latest valid code for the phone. Returns true when it matches. */
export async function verifyOtp(phone: string, code: string): Promise<boolean> {
  const otp = await db.otpCode.findFirst({
    where: { phone, usedAt: null, expiresAt: { gt: new Date() } },
    orderBy: { createdAt: "desc" },
  });
  if (!otp || otp.attempts >= MAX_ATTEMPTS) return false;
  const a = Buffer.from(otp.codeHash, "hex");
  const b = Buffer.from(hash(phone, code), "hex");
  const ok = a.length === b.length && timingSafeEqual(a, b);
  await db.otpCode.update({
    where: { id: otp.id },
    data: ok ? { usedAt: new Date() } : { attempts: { increment: 1 } },
  });
  return ok;
}
