import { NextResponse } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { PACKS, type PackId } from "@/lib/credits";
import { db } from "@/lib/db";
import { createOrder, razorpayConfigured, razorpayKeyId } from "@/lib/payments/razorpay";

const Body = z.object({ pack: z.enum(Object.keys(PACKS) as [PackId, ...PackId[]]) });

/** Creates a Razorpay order for a credit pack. The amount comes from the server's price list, never the client. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id || session.user.role !== "institution") return NextResponse.json({ error: "Sign in as a college." }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Unknown pack." }, { status: 400 });
  const member = await db.institutionMember.findFirst({ where: { userId: session.user.id, status: "APPROVED" }, include: { institution: true } });
  if (!member) return NextResponse.json({ error: "Your college account is waiting for approval." }, { status: 403 });

  const pack = PACKS[parsed.data.pack];
  if (!razorpayConfigured()) return NextResponse.json({ error: "Payments are not configured yet." }, { status: 503 });
  const order = await createOrder(pack.pricePaise, `sw_${Date.now()}`, { pack: pack.id, institution: member.institutionId });
  const orderId = order.id;
  const payment = await db.payment.create({
    data: { institutionId: member.institutionId, pack: pack.id, credits: pack.credits, amountPaise: pack.pricePaise, razorpayOrderId: orderId, createdById: session.user.id },
  });
  await audit(session.user.id, "payment.order_created", "Payment", payment.id, { pack: pack.id, orderId });
  return NextResponse.json({
    orderId,
    amount: pack.pricePaise,
    currency: "INR",
    keyId: razorpayKeyId(),
    name: member.institution.name,
    email: session.user.email,
  });
}
