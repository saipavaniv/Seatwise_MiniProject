"use client";

import { useState, useTransition } from "react";

import { reportCollege } from "@/app/actions/student";
import { Button } from "@/components/ui/button";
import { REPORT_REASONS, type ReportReason } from "@/lib/privacy";

/** "Report this college": goes to Seatwise admins only. The college is warned anonymously. */
export function ReportCollege({ institutionId, offerId, consentId, collegeName }: { institutionId: string; offerId?: string; consentId?: string; collegeName: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason>("TOO_MANY_CALLS");
  const [details, setDetails] = useState("");
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) return <span className="text-xs text-safe" role="status">{done}</span>;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-xs text-muted underline underline-offset-2 hover:text-danger">Report this college</button>;
  return (
    <div className="w-full rounded-md border border-danger/30 bg-danger-wash p-3 text-sm" role="group" aria-label={`Report ${collegeName}`}>
      <div className="font-semibold">Report {collegeName}</div>
      <p className="mt-0.5 text-xs text-ink-2">Only Seatwise sees this. The college gets a warning but never learns who reported.</p>
      <label className="mt-2 block text-xs font-medium" htmlFor={`reason-${institutionId}`}>What happened?</label>
      <select id={`reason-${institutionId}`} value={reason} onChange={(e) => setReason(e.target.value as ReportReason)} className="mt-1 h-9 w-full rounded-md border border-rule-strong bg-paper px-2 text-sm">
        {REPORT_REASONS.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
      </select>
      <label className="mt-2 block text-xs font-medium" htmlFor={`details-${institutionId}`}>Details (optional)</label>
      <textarea id={`details-${institutionId}`} value={details} onChange={(e) => setDetails(e.target.value)} maxLength={1000} rows={3} placeholder="When, how often, what they said" className="mt-1 w-full rounded-md border border-rule-strong bg-paper p-2 text-sm" />
      {error ? <p className="mt-1 text-xs text-danger" role="alert">{error}</p> : null}
      <div className="mt-2 flex items-center gap-2">
        <Button size="sm" variant="danger" disabled={pending} onClick={() => start(async () => {
          const r = await reportCollege({ institutionId, offerId, consentId, reason, details: details || undefined });
          if (r.ok) setDone("Reported. Seatwise will review it; the college won't know it was you.");
          else setError(r.error);
        })}>{pending ? "Sending…" : "Send report"}</Button>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted">Cancel</button>
      </div>
    </div>
  );
}
