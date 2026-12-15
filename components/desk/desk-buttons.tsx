"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { acknowledgeWarning, unlockContacts, withdrawOffer } from "@/app/actions/desk";
import { Button } from "@/components/ui/button";

export function UnlockButton({ consentIds, label }: { consentIds: string[]; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      {msg ? <span className="text-xs text-danger">{msg}</span> : null}
      <Button size="sm" disabled={pending || !consentIds.length} onClick={() => start(async () => {
        const r = await unlockContacts({ consentIds });
        if (r.ok) router.refresh(); else setMsg(r.error);
      })}>{pending ? "Opening…" : label}</Button>
    </span>
  );
}

export function WithdrawOfferButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button disabled={pending} onClick={() => start(() => withdrawOffer(id))} className="text-xs text-muted underline underline-offset-2 hover:text-danger">Withdraw</button>;
}

export function AcknowledgeWarning({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(async () => { await acknowledgeWarning(id); })}>{pending ? "…" : "I have read this"}</Button>;
}
