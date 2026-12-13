import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Where a figure came from. Every number on Seatwise carries one of these. */
export type Provenance = "official" | "forecast" | "self" | "uploaded" | "checked" | "college";
const PROV: Record<Provenance, { label: string; cls: string }> = {
  official: { label: "Official", cls: "text-teal border-teal/40" },
  forecast: { label: "Forecast", cls: "text-info border-info/40" },
  self: { label: "Self-reported", cls: "text-muted border-rule-strong" },
  uploaded: { label: "Uploaded", cls: "text-ink-2 border-rule-strong" },
  checked: { label: "Checked", cls: "text-safe border-safe/40" },
  college: { label: "Reported by college", cls: "text-accent-ink border-accent/50" },
};
export function Prov({ kind, className }: { kind: Provenance; className?: string }) {
  const p = PROV[kind];
  return <span className={cn("inline-flex items-center rounded-sm border px-1.5 py-px font-mono text-[10px] uppercase tracking-wider", p.cls, className)}>{p.label}</span>;
}

export type Band = "safe" | "target" | "reach";
const BAND: Record<Band, { label: string; dot: string; text: string; wash: string }> = {
  safe: { label: "Safe", dot: "bg-safe", text: "text-safe", wash: "bg-safe-wash" },
  target: { label: "Target", dot: "bg-target", text: "text-target", wash: "bg-target-wash" },
  reach: { label: "Reach", dot: "bg-reach", text: "text-reach", wash: "bg-reach-wash" },
};
export function BandTag({ band, className }: { band: Band; className?: string }) {
  const b = BAND[band];
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-sm px-1.5 py-0.5 text-xs font-medium", b.wash, b.text, className)}>
      <span className={cn("size-1.5 rounded-[1px]", b.dot)} />
      {b.label}
    </span>
  );
}

export function Tag({ children, tone = "neutral", className }: { children: ReactNode; tone?: "neutral" | "accent" | "brand" | "safe" | "danger" | "info" | "target" | "reach"; className?: string }) {
  const tones = {
    neutral: "bg-wash text-ink-2",
    accent: "bg-accent-wash text-accent-ink",
    brand: "bg-brand-wash text-brand",
    safe: "bg-safe-wash text-safe",
    danger: "bg-danger-wash text-danger",
    info: "bg-info-wash text-info",
    target: "bg-target-wash text-target",
    reach: "bg-reach-wash text-reach",
  };
  return <span className={cn("inline-flex items-center rounded-sm px-1.5 py-0.5 text-xs font-medium", tones[tone], className)}>{children}</span>;
}

export function PageHeader({ eyebrow, title, description, actions }: { eyebrow?: ReactNode; title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 border-b border-rule pb-5 mb-6">
      <div className="max-w-2xl">
        {eyebrow ? <div className="eyebrow mb-2">{eyebrow}</div> : null}
        <h1 className="display text-[32px] font-medium leading-tight">{title}</h1>
        {description ? <p className="mt-1.5 text-sm text-muted leading-relaxed">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ title, action, children, className, pad = true }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string; pad?: boolean }) {
  return (
    <section className={cn("rounded-lg border border-rule bg-paper shadow-[0_1px_2px_rgba(60,40,20,0.04)]", className)}>
      {title ? (
        <header className="flex items-center justify-between gap-3 border-b border-rule px-4 py-3">
          <h2 className="text-sm font-semibold">{title}</h2>
          {action}
        </header>
      ) : null}
      <div className={pad ? "p-4" : ""}>{children}</div>
    </section>
  );
}

export function Stat({ label, value, sub, className }: { label: string; value: ReactNode; sub?: ReactNode; className?: string }) {
  return (
    <div className={cn("px-4 py-3", className)}>
      <div className="text-xs text-muted">{label}</div>
      <div className="num display mt-1 text-[28px] font-medium leading-none">{value}</div>
      {sub ? <div className="mt-0.5 text-xs text-muted">{sub}</div> : null}
    </div>
  );
}

export function StatRow({ children }: { children: ReactNode }) {
  return <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-rule rounded-lg border border-rule bg-paper shadow-[0_1px_2px_rgba(60,40,20,0.04)] border-t-[3px] border-t-brand [&>*:nth-child(n+3)]:border-t md:[&>*:nth-child(n+3)]:border-t-0 border-rule">{children}</div>;
}

export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-rule-strong px-6 py-10 text-center">
      <div className="text-sm font-semibold">{title}</div>
      {children ? <div className="mx-auto mt-1 max-w-md text-sm text-muted">{children}</div> : null}
      {action ? <div className="mt-4 flex justify-center">{action}</div> : null}
    </div>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "accent" | "danger" | "safe"; title?: string; children: ReactNode }) {
  const t = { info: "border-info/30 bg-info-wash", accent: "border-accent/30 bg-accent-wash", danger: "border-danger/30 bg-danger-wash", safe: "border-safe/30 bg-safe-wash" }[tone];
  return (
    <div className={cn("rounded-md border px-4 py-3 text-sm", t)}>
      {title ? <div className="font-semibold mb-0.5">{title}</div> : null}
      <div className="text-ink-2 leading-relaxed">{children}</div>
    </div>
  );
}

export function SourceLine({ children }: { children: ReactNode }) {
  return <p className="mt-2 font-mono text-[11px] leading-relaxed text-subtle">Source: {children}</p>;
}
