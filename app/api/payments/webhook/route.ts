import { NextResponse } from "next/server";

import { db } from "@/lib/db";
import { Prisma } from "@/lib/generated/prisma/client";
import { fulfilOrder } from "@/lib/payments/fulfil";
import { verifyWebhookSignature } from "@/lib/payments/razorpay";

/**
 * Razorpay webhook (payment.captured, order.paid). Verified with the webhook secret over the raw body,
 * and idempotent on the event id: a replayed event is acknowledged and ignored.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const sig = req.headers.get("x-razorpay-signature") ?? "";
  if (!verifyWebhookSignature(raw, sig)) return NextResponse.json({ error: "bad signature" }, { status: 400 });
  const body = JSON.parse(raw) as { event: string; payload?: { payment?: { entity?: { id: string; order_id: string; status: string } } } };
  const eventId = req.headers.get("x-razorpay-event-id") ?? `${body.event}:${body.payload?.payment?.entity?.id ?? "na"}`;
  try {
    await db.webhookEvent.create({ data: { id: eventId, type: body.event, payload: body as unknown as Prisma.InputJsonValue } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return NextResponse.json({ ok: true, duplicate: true });
    throw e;
  }
  const p = body.payload?.payment?.entity;
  if ((body.event === "payment.captured" || body.event === "order.paid") && p?.order_id) await fulfilOrder(p.order_id, p.id, "webhook");
  if (body.event === "payment.failed" && p?.order_id) await db.payment.updateMany({ where: { razorpayOrderId: p.order_id, status: "CREATED" }, data: { status: "FAILED" } });
  return NextResponse.json({ ok: true });
}
