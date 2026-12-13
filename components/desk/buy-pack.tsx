"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";

type RazorpayResponse = { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string };
declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckout() {
  return new Promise<boolean>((resolve) => {
    if (window.Razorpay) return resolve(true);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve(true);
    s.onerror = () => resolve(false);
    document.body.appendChild(s);
  });
}

export function BuyPack({ pack, label, disabled }: { pack: string; label: string; disabled?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function buy() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/payments/order", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ pack }) });
    const order = await res.json();
    if (!res.ok) { setMsg(order.error ?? "Could not start payment."); setBusy(false); return; }
    if (!(await loadCheckout()) || !window.Razorpay) { setMsg("Could not load Razorpay Checkout."); setBusy(false); return; }
    const rzp = new window.Razorpay({
      key: order.keyId, order_id: order.orderId, amount: order.amount, currency: "INR", name: "Seatwise", description: `${label} · Connect Credits`,
      prefill: { email: order.email ?? undefined, name: order.name }, theme: { color: "#7b1e2e" },
      handler: async (r: RazorpayResponse) => {
        const v = await fetch("/api/payments/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(r) });
        setMsg(v.ok ? "Payment verified. Credits added." : "Payment received but verification failed. Contact support with your payment ID.");
        router.refresh();
      },
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.on("payment.failed", () => setMsg("Payment failed. No credits were added."));
    rzp.open();
    setBusy(false);
  }

  return (
    <div>
      <Button className="w-full" disabled={busy || disabled} onClick={buy}>{busy ? "Starting…" : `Buy ${label}`}</Button>
      {msg ? <p className="mt-2 text-xs text-muted">{msg}</p> : null}
    </div>
  );
}
