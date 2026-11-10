import { z } from "zod";
import { FEES } from "@/config/fees";
import { normalizePhone } from "@/lib/format";

/** Shared between the client (wizard, forms) and the server (actions, route handlers). */

export const phoneSchema = z
  .string()
  .trim()
  .transform((v, ctx) => {
    const p = normalizePhone(v);
    if (!p) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "phone_invalid" });
      return z.NEVER;
    }
    return p;
  });

export const otpRequestSchema = z.object({
  phone: phoneSchema,
  name: z.string().trim().max(60).optional(),
});

export const otpVerifySchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().regex(/^\d{6}$/, "code_invalid"),
  name: z.string().trim().max(60).optional(),
});

export const PAYMENT_METHODS = ["INSTAPAY", "CARD", "BANK_CARD", "WALLET", "FAWRY"] as const;
export type PaymentMethodId = (typeof PAYMENT_METHODS)[number];

export const amountEgpSchema = z.coerce
  .number()
  .int()
  .refine((v) => (FEES.amounts as readonly number[]).includes(v), "amount_invalid");
export const monthsSchema = z.coerce
  .number()
  .int()
  .refine((v) => (FEES.durations as readonly number[]).includes(v), "months_invalid");

/** Wizard choices kept in the URL (steps 1–4). */
export const joinChoicesSchema = z
  .object({
    amount: amountEgpSchema.default(20000),
    n: monthsSchema.default(10),
    slot: z.coerce.number().int().min(1).max(12).default(5),
    pay: z.enum(PAYMENT_METHODS).default("INSTAPAY"),
  })
  .transform((v) => ({ ...v, slot: Math.min(v.slot, v.n) }));
export type JoinChoices = z.infer<typeof joinChoicesSchema>;

export const addressSchema = z.object({
  governorate: z.string().trim().min(2, "required").max(40),
  area: z.string().trim().min(2, "required").max(60),
  line: z.string().trim().min(4, "required").max(160),
});

export const confirmJoinSchema = z.object({
  amount: amountEgpSchema,
  n: monthsSchema,
  slot: z.coerce.number().int().min(1).max(12),
  pay: z.enum(PAYMENT_METHODS),
  address: addressSchema,
  agree: z.literal(true),
  referralCode: z.string().trim().max(32).optional(),
});

export const kycUploadSchema = z.object({ kind: z.enum(["front", "back", "extra"]) });

/** Browser-side file checks for the (mock) ID upload. The file itself is discarded. */
export const UPLOAD_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
export const UPLOAD_MAX_BYTES = 5 * 1024 * 1024;

export const contactSchema = z.object({
  name: z.string().trim().min(2, "required").max(80),
  phone: phoneSchema,
  topic: z.enum(["circle", "payment", "card", "other"]),
  message: z.string().trim().min(5, "too_short").max(2000),
});

export const profileSchema = z.object({
  name: z.string().trim().min(2, "required").max(60),
  governorate: z.string().trim().max(40).optional().default(""),
  area: z.string().trim().max(60).optional().default(""),
  line: z.string().trim().max(160).optional().default(""),
});
