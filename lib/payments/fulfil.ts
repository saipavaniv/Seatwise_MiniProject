import "server-only";

import { audit, notify } from "@/lib/audit";
import { db } from "@/lib/db";

/**
 * Mark an order paid and add its credits. Safe to call twice (checkout callback and webhook both do):
 * the status flip is conditional and the ledger row is unique on (reason, refId).
 */
export async function fulfilOrder(orderId: string, paymentId: string, via: "checkout" | "webhook") {
  const result = await db.$transaction(async (tx) => {
    const payment = await tx.payment.findUnique({ where: { razorpayOrderId: orderId } });
    if (!payment) return { ok: false as const, reason: "unknown order" };
    if (payment.status === "PAID") return { ok: true as const, already: true, payment };
    const flipped = await tx.payment.updateMany({
      where: { id: payment.id, status: { not: "PAID" } },
      data: { status: "PAID", razorpayPaymentId: paymentId, paidAt: new Date() },
    });
    if (flipped.count === 0) return { ok: true as const, already: true, payment };
    await tx.creditLedger.create({
      data: { institutionId: payment.institutionId, delta: payment.credits, reason: "PURCHASE", refId: payment.id, note: `${payment.pack} pack · ${paymentId}`, createdById: payment.createdById },
    });
    return { ok: true as const, already: false, payment };
  });
  if (result.ok && !result.already) {
    await audit(result.payment.createdById, `payment.paid.${via}`, "Payment", result.payment.id, { orderId, paymentId, credits: result.payment.credits });
    await notify(result.payment.createdById, "payment", "Payment received", `${result.payment.credits} Connect Credits added to your balance.`, "/desk/credits");
  }
  return result;
}
