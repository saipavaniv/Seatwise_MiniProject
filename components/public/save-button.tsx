"use client";

import { useState, useTransition } from "react";

import { toggleSaved } from "@/app/actions/student";
import { track } from "@/lib/intent/client";

export function SaveButton({ institutionId, saved: initial, state }: { institutionId: string; saved: boolean; state: string }) {
  const [saved, setSaved] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <button
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await toggleSaved(institutionId);
          setSaved(r.saved);
          if (r.saved) track("save", { institutionId, state });
        })
      }
      className="h-9 rounded-md border border-rule-strong px-3 text-sm hover:border-ink disabled:opacity-50"
    >
      {saved ? "Saved to shortlist" : "Save to shortlist"}
    </button>
  );
}

export function TrackedLink({ href, institutionId, children }: { href: string; institutionId: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link" onClick={() => track("apply_link", { institutionId })}>
      {children}
    </a>
  );
}
