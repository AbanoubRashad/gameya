"use server";

import { headers } from "next/headers";
import { db } from "@/lib/db";
import { rateLimiter } from "@/lib/ratelimit";
import { contactSchema } from "@/lib/validation";

export type ContactState =
  | { status: "idle" }
  | { status: "ok" }
  | { status: "error"; fieldErrors?: Record<string, string>; error?: "rate_limited" | "generic" };

export async function sendContact(_prev: ContactState, form: FormData): Promise<ContactState> {
  const parsed = contactSchema.safeParse({
    name: form.get("name"),
    phone: form.get("phone"),
    topic: form.get("topic"),
    message: form.get("message"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) fieldErrors[String(issue.path[0])] ??= issue.message;
    return { status: "error", fieldErrors };
  }

  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
  const rl = await rateLimiter.limit(`contact:${ip}`, 3, 10 * 60_000);
  if (!rl.ok) return { status: "error", error: "rate_limited" };

  try {
    await db.contactMessage.create({ data: { ...parsed.data, ip } });
  } catch {
    return { status: "error", error: "generic" };
  }
  return { status: "ok" };
}
