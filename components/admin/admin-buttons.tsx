"use client";

import { useState, useTransition } from "react";

import { decideMember, decideReports, grantCredits, markRecordChecked } from "@/app/actions/admin";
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

export function ReportDecision({ institutionId, collegeName, reasonLabel }: { institutionId: string; collegeName: string; reasonLabel: string }) {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState(`Seatwise has received a complaint from a student about your admissions team (${reasonLabel.toLowerCase()}). Please contact students only through Seatwise, respect their choices, and never ask for money to hold a seat. Further complaints will pause your offers.`);
  const [result, setResult] = useState<string | null>(null);
  const act = (a: "warn" | "pause" | "dismiss") =>
    start(async () => {
      const r = await decideReports(institutionId, a, msg);
      setResult(r.ok ? (a === "dismiss" ? "Dismissed." : a === "pause" ? `Warning sent to ${collegeName}; offers paused for 14 days.` : `Anonymous warning sent to ${collegeName}.`) : r.error);
    });
  return (
    <div className="space-y-2">
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={3} maxLength={800} aria-label="Message to the college" className="w-full rounded-md border border-rule-strong p-2 text-xs leading-relaxed" />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" disabled={pending} onClick={() => act("warn")}>Send anonymous warning</Button>
        <Button size="sm" variant="secondary" disabled={pending} onClick={() => act("pause")}>Warn and pause offers 14 days</Button>
        <button disabled={pending} onClick={() => act("dismiss")} className="text-xs text-muted underline underline-offset-2">Dismiss</button>
        {result ? <span className="text-xs text-muted" role="status">{result}</span> : null}
      </div>
    </div>
  );
}
