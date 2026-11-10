import { NextResponse, type NextRequest } from "next/server";
import { runTick } from "@/lib/jobs/run";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Daily job, called by Vercel Cron with `Authorization: Bearer $CRON_SECRET`. Idempotent. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const summary = await runTick(new Date());
  return NextResponse.json({ ok: true, summary });
}
