import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

/** Razorpay Orders API and signature checks. Test keys start with rzp_test_. */
const KEY_ID = () => process.env.RAZORPAY_KEY_ID ?? "";
const KEY_SECRET = () => process.env.RAZORPAY_KEY_SECRET ?? "";
const WEBHOOK_SECRET = () => process.env.RAZORPAY_WEBHOOK_SECRET ?? "";

export const razorpayConfigured = () => Boolean(KEY_ID() && KEY_SECRET());
export const razorpayKeyId = () => KEY_ID();
export const razorpayTestMode = () => KEY_ID().startsWith("rzp_test_");

export async function createOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Basic ${Buffer.from(`${KEY_ID()}:${KEY_SECRET()}`).toString("base64")}` },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt, notes }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Razorpay order failed: ${res.status} ${await res.text()}`);
  return (await res.json()) as { id: string; amount: number; currency: string; status: string };
}

function safeEqualHex(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checkout signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyPaymentSignature(orderId: string, paymentId: string, signature: string, secret = KEY_SECRET()) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  return safeEqualHex(createHmac("sha256", secret).update(`${orderId}|${paymentId}`).digest("hex"), signature);
}

/** Webhook signature = HMAC_SHA256(raw body, webhook_secret). */
export function verifyWebhookSignature(rawBody: string, signature: string, secret = WEBHOOK_SECRET()) {
  if (!secret || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  return safeEqualHex(createHmac("sha256", secret).update(rawBody).digest("hex"), signature);
}
