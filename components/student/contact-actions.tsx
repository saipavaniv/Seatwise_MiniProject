"use client";

import { useState, useTransition } from "react";

import { rateContact, withdrawConsent } from "@/app/actions/student";
import { cn } from "@/lib/utils";

export function WithdrawButton({ id, unlockedRecently }: { id: string; unlockedRecently: boolean }) {
  const [pending, start] = useTransition();
  const [confirm, setConfirm] = useState(false);
  if (!confirm) return <button onClick={() => setConfirm(true)} className="h-8 rounded-md border border-rule-strong px-3 text-[13px] hover:border-danger hover:text-danger">Withdraw</button>;
  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className="text-muted">{unlockedRecently ? "They lose access and get their credit back." : "They lose access to your details."}</span>
      <button disabled={pending} onClick={() => start(async () => { await withdrawConsent(id); })} className="h-8 rounded-md bg-danger px-3 text-[13px] text-white">Confirm</button>
      <button onClick={() => setConfirm(false)} className="text-muted">Cancel</button>
    </span>
  );
}

export function RateContact({ id, current }: { id: string; current: string | null }) {
  const [value, setValue] = useState(current);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className="mr-1 text-muted">Their contact was</span>
      {(["HELPFUL", "PUSHY", "SPAM"] as const).map((r) => (
        <button
          key={r}
          disabled={pending}
          onClick={() => start(async () => { await rateContact(id, r); setValue(r); })}
          className={cn("h-7 rounded-md border px-2", value === r ? (r === "HELPFUL" ? "border-safe bg-safe-wash text-safe" : "border-danger bg-danger-wash text-danger") : "border-rule-strong hover:border-ink")}
        >
          {r.toLowerCase()}
        </button>
      ))}
    </span>
  );
}
