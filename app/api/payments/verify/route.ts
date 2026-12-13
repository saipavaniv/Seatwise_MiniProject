import { NextResponse } from "next/server";
import { z } from "zod";

import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { fulfilOrder } from "@/lib/payments/fulfil";
import { verifyPaymentSignature } from "@/lib/payments/razorpay";

const Body = z.object({ razorpay_order_id: z.string().max(64), razorpay_payment_id: z.string().max(64), razorpay_signature: z.string().max(128) });

/** Checkout success handler: verify HMAC(order_id|payment_id) before crediting anything. */
export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: sig } = parsed.data;
  const payment = await db.payment.findUnique({ where: { razorpayOrderId: orderId } });
  if (!payment || payment.createdById !== session.user.id) return NextResponse.json({ error: "unknown order" }, { status: 404 });
  if (!verifyPaymentSignature(orderId, paymentId, sig)) {
    await db.payment.updateMany({ where: { id: payment.id, status: "CREATED" }, data: { status: "FAILED" } });
    await audit(session.user.id, "payment.signature_failed", "Payment", payment.id, { orderId });
    return NextResponse.json({ error: "Signature check failed. No credits were added." }, { status: 400 });
  }
  const r = await fulfilOrder(orderId, paymentId, "checkout");
  return NextResponse.json({ ok: r.ok });
}
