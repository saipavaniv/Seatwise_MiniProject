"use client";

import { useState, useTransition } from "react";

import { decideMember, grantCredits, markRecordChecked } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

export function DecideButtons({ id }: { id: string }) {
  const [pending, start] = useTransition();
  const [note, setNote] = useState("");
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (sent if rejected)" className="h-8 w-48 rounded-md border border-rule-strong px-2 text-xs" />
      <Button size="sm" variant="secondary" disabled={pending} onClick={() => start(() => decideMember(id, "REJECTED", note || undefined))}>Reject</Button>
      <Button size="sm" disabled={pending} onClick={() => start(() => decideMember(id, "APPROVED"))}>Approve</Button>
    </div>
  );
}

export function CheckRecordButton({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return <button disabled={pending} onClick={() => start(() => markRecordChecked(id))} className="text-xs underline underline-offset-2">{pending ? "…" : "Mark checked"}</button>;
}

export function GrantForm({ institutions }: { institutions: { id: string; name: string }[] }) {
  const [pending, start] = useTransition();
  const [inst, setInst] = useState(institutions[0]?.id ?? "");
  const [n, setN] = useState(5);
  const [note, setNote] = useState("Pilot credits");
  return (
    <div className="flex flex-wrap items-end gap-2">
      <select value={inst} onChange={(e) => setInst(e.target.value)} className="h-9 max-w-xs rounded-md border border-rule-strong px-2 text-sm">{institutions.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
      <input type="number" value={n} onChange={(e) => setN(Number(e.target.value))} className="h-9 w-20 rounded-md border border-rule-strong px-2 text-sm" />
      <input value={note} onChange={(e) => setNote(e.target.value)} className="h-9 w-48 rounded-md border border-rule-strong px-2 text-sm" />
      <Button size="md" variant="secondary" disabled={pending || !inst} onClick={() => start(() => grantCredits(inst, n, note))}>Grant</Button>
    </div>
  );
}
