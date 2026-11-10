import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { currentUser } from "@/auth";
import { db } from "@/lib/db";
import { renderContract } from "@/lib/contract-pdf";

export const runtime = "nodejs";

/** Server-rendered contract PDF, generated on demand from the stored membership (owner or admin only). */
export async function GET(req: NextRequest, { params }: { params: Promise<{ membershipId: string }> }) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const id = z.string().cuid().safeParse((await params).membershipId);
  if (!id.success) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const m = await db.membership.findUnique({
    where: { id: id.data },
    include: {
      user: { include: { address: true } },
      circle: true,
      slot: true,
      payout: true,
      installments: { orderBy: { monthIndex: "asc" } },
    },
  });
  if (!m || (m.userId !== user.id && user.role !== "ADMIN")) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const locale = req.nextUrl.searchParams.get("locale") === "en" ? "en" : "ar";
  const a = m.user.address;
  const pdf = await renderContract({
    locale,
    memberName: m.user.name,
    phone: m.user.phone,
    address: a ? `${a.line}، ${a.area}، ${a.governorate}` : "",
    circleName: m.circle.name ?? "جمعية",
    payoutAmount: m.circle.payoutAmount,
    months: m.circle.months,
    slot: m.slot.position,
    feePct: Number(m.slot.feePct),
    payoutDate: m.payout?.scheduledFor ?? m.circle.startDate,
    paymentMethod: m.paymentMethod,
    signedAt: m.contractSignedAt,
    installments: m.installments,
    contractId: m.id,
  });

  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="gameya-contract-${m.id.slice(-6)}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
