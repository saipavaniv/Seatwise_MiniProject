import Link from "next/link";

import type { Action, Step } from "@/lib/guide";
import { cn } from "@/lib/utils";

export function Journey({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-rule bg-rule md:grid-cols-4" aria-label="Where you are">
      {steps.map((s, i) => (
        <li key={s.label} className={cn("bg-paper px-4 py-3", s.state === "now" && "bg-brand-wash")}>
          <div className="flex items-center gap-2">
            <span className={cn("grid size-6 shrink-0 place-items-center rounded-full text-[11px] font-semibold", s.state === "done" ? "bg-teal text-white" : s.state === "now" ? "bg-brand text-white" : "bg-wash-2 text-muted")}>{s.state === "done" ? "✓" : i + 1}</span>
            <span className={cn("text-sm", s.state === "todo" ? "text-muted" : "font-medium")}>{s.label}</span>
          </div>
          <div className="mt-1 pl-8 text-xs text-muted">{s.hint}</div>
        </li>
      ))}
    </ol>
  );
}

const TONE = {
  brand: "border-brand/30 bg-brand text-white",
  accent: "border-accent/40 bg-accent-wash text-ink",
  safe: "border-safe/30 bg-safe-wash text-ink",
  calm: "border-rule bg-paper text-ink",
} as const;

export function NextStep({ action, extra }: { action: Action; extra?: React.ReactNode }) {
  const dark = action.tone === "brand";
  return (
    <section className={cn("rounded-xl border p-5 md:p-6", TONE[action.tone])} aria-label="Do this next">
      <div className={cn("font-mono text-[11px] uppercase tracking-wider", dark ? "text-white/70" : "text-subtle")}>{action.tone === "calm" ? "Status" : "Do this next"}</div>
      <div className="mt-1 flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h2 className="display text-[22px] font-medium leading-snug">{action.title}</h2>
          <p className={cn("mt-1 text-sm leading-relaxed", dark ? "text-white/85" : "text-muted")}>{action.body}</p>
          {extra}
        </div>
        {action.cta ? (
          action.cta.external ? (
            <a href={action.cta.href} target="_blank" rel="noreferrer" className={cn("inline-flex h-10 items-center rounded-md px-4 text-sm font-medium", dark ? "bg-white text-brand hover:bg-cream" : "bg-ink text-white hover:bg-ink-2")}>{action.cta.label} ↗</a>
          ) : (
            <Link href={action.cta.href} className={cn("inline-flex h-10 items-center rounded-md px-4 text-sm font-medium", dark ? "bg-white text-brand hover:bg-cream" : "bg-ink text-white hover:bg-ink-2")}>{action.cta.label}</Link>
          )
        ) : null}
      </div>
    </section>
  );
}

export function OwnershipTag({ o }: { o: string | null }) {
  if (!o) return null;
  const label = o === "government" ? "Government" : o === "aided" ? "Govt-aided" : "Private";
  return <span className={cn("rounded px-1.5 py-0.5 text-[11px] font-medium", o === "private" ? "bg-reach-wash text-reach" : "bg-teal-wash text-teal")}>{label}</span>;
}
