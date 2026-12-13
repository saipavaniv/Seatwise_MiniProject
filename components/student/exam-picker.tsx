"use client";

import { Field, Input, Select } from "@/components/ui/field";
import { eligibility, eventsFor, statusLine, type ExamLite } from "@/lib/exams";
import { cn } from "@/lib/utils";

export type ExamPick = { examId: string; status: "planning" | "appeared" | "result"; score?: number };
export type JeeExtras = { jeeMainPercentile?: number; categoryRank?: number; gender: "Neutral" | "Female" };

const num = (v: string) => (v === "" ? undefined : Number(v));

export function ExamPicker({
  catalog, value, onChange, stream, category, class12Percent, homeState, jee, onJee,
}: {
  catalog: ExamLite[];
  value: ExamPick[];
  onChange: (v: ExamPick[]) => void;
  stream: string | null;
  category: string;
  class12Percent?: number | null;
  homeState?: string | null;
  jee: JeeExtras;
  onJee: (p: Partial<JeeExtras>) => void;
}) {
  const open = catalog.filter((e) => !stream || e.streams.includes(stream));
  const national = open.filter((e) => !e.homeState);
  const mineState = open.filter((e) => e.homeState && e.homeState === homeState);
  const otherStates = open.filter((e) => e.homeState && e.homeState !== homeState);
  const picked = new Set(value.map((v) => v.examId));
  const toggle = (id: string) => onChange(picked.has(id) ? value.filter((v) => v.examId !== id) : [...value, { examId: id, status: "planning" }]);
  const patch = (id: string, p: Partial<ExamPick>) => onChange(value.map((v) => (v.examId === id ? { ...v, ...p } : v)));
  const byId = new Map(catalog.map((e) => [e.id, e]));

  const chip = (e: ExamLite) => {
    const el = eligibility(e, { class12Percent, category, stream });
    const on = picked.has(e.id);
    return (
      <button
        key={e.id}
        type="button"
        onClick={() => toggle(e.id)}
        aria-pressed={on}
        className={cn("group rounded-lg border px-3 py-2 text-left transition-colors", on ? "border-brand bg-brand text-white" : "border-rule-strong bg-paper hover:border-ink")}
      >
        <div className="flex items-center gap-1.5 text-sm font-medium">
          {e.name}
          {el.state === "below" ? <span className={cn("rounded px-1 text-[10px] font-semibold", on ? "bg-white/20" : "bg-accent-wash text-accent-ink")}>needs {el.need}%</span> : null}
        </div>
        <div className={cn("text-[11px]", on ? "text-white/75" : "text-muted")}>{e.scope}</div>
      </button>
    );
  };

  return (
    <div className="space-y-5">
      <div>
        <div className="mb-2 text-[13px] font-medium">National</div>
        <div className="flex flex-wrap gap-2">{national.map(chip)}</div>
      </div>
      {mineState.length ? (
        <div>
          <div className="mb-2 text-[13px] font-medium">Your state</div>
          <div className="flex flex-wrap gap-2">{mineState.map(chip)}</div>
        </div>
      ) : null}
      {otherStates.length ? (
        <details className="group" open={value.some((v) => otherStates.some((o) => o.id === v.examId))}>
          <summary className="cursor-pointer select-none text-[13px] font-medium text-muted hover:text-ink">Other states&apos; exams ({otherStates.length})</summary>
          <div className="mt-2 flex flex-wrap gap-2">{otherStates.map(chip)}</div>
        </details>
      ) : null}

      {value.length ? (
        <ul className="divide-y divide-rule rounded-lg border border-rule bg-wash/60">
          {value.map((v) => {
            const e = byId.get(v.examId);
            if (!e) return null;
            const el = eligibility(e, { class12Percent, category, stream });
            const st = statusLine(eventsFor(e.events, stream));
            return (
              <li key={v.examId} className="grid gap-3 p-3 md:grid-cols-[180px_1fr]">
                <div>
                  <div className="font-medium">{e.name}</div>
                  <div className={cn("text-xs", st.tone === "safe" ? "text-safe" : st.tone === "accent" ? "text-accent-ink" : "text-muted")}>{st.text}</div>
                  <div className={cn("mt-0.5 text-xs", el.state === "below" ? "text-danger" : el.state === "ok" ? "text-safe" : "text-muted")}>{el.state === "ok" ? "✓ " : el.state === "below" ? "! " : ""}{el.text}</div>
                </div>
                <div className="space-y-3">
                  <div className="inline-flex rounded-md border border-rule-strong bg-paper p-0.5 text-[13px]">
                    {([["planning", "Will write"], ["appeared", "Written"], ["result", "Have result"]] as const).map(([k, l]) => (
                      <button key={k} type="button" onClick={() => patch(v.examId, { status: k, score: k === "result" ? v.score : undefined })} className={cn("rounded px-2.5 py-1", v.status === k ? "bg-ink text-white" : "text-ink-2 hover:bg-wash")}>{l}</button>
                    ))}
                  </div>
                  {v.status === "result" && e.scoreKind ? (
                    <div className="grid gap-3 md:grid-cols-3">
                      <Field label={e.scoreLabel ?? "Score"}>
                        <Input type="number" inputMode="decimal" step={e.scoreKind === "percentile" ? "0.0000001" : "1"} min={0} max={e.scoreMax ?? undefined} value={v.score ?? ""} onChange={(x) => patch(v.examId, { score: num(x.target.value) })} />
                      </Field>
                      {e.id === "jee-main" ? (
                        <>
                          <Field label="Percentile (optional)">
                            <Input type="number" step="0.0000001" value={jee.jeeMainPercentile ?? ""} onChange={(x) => onJee({ jeeMainPercentile: num(x.target.value) })} />
                          </Field>
                          {category !== "OPEN" ? (
                            <Field label="Category rank" hint="For reserved seats">
                              <Input type="number" value={jee.categoryRank ?? ""} onChange={(x) => onJee({ categoryRank: num(x.target.value) })} />
                            </Field>
                          ) : (
                            <Field label="Seat pool">
                              <Select value={jee.gender} onChange={(x) => onJee({ gender: x.target.value as JeeExtras["gender"] })}>
                                <option value="Neutral">Gender-neutral</option>
                                <option value="Female">Female (also neutral)</option>
                              </Select>
                            </Field>
                          )}
                        </>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-lg border border-dashed border-rule-strong px-4 py-3 text-sm text-muted">
          Not writing any entrance exam? That is fine. Many colleges admit on Class 12 marks, and colleges on Seatwise can still find you.
        </p>
      )}
      <p className="text-xs text-muted">Looking for UPSC, CAT or GATE? Those come after a degree. Seatwise covers admission after Class 12.</p>
    </div>
  );
}

export function Segmented<T extends string>({ value, onChange, options, className }: { value: T; onChange: (v: T) => void; options: readonly (readonly [T, string])[]; className?: string }) {
  return (
    <div className={cn("inline-flex rounded-md border border-rule-strong bg-paper p-0.5 text-sm", className)} role="radiogroup">
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)} className={cn("rounded px-3 py-1.5", value === k ? "bg-ink text-white" : "text-ink-2 hover:bg-wash")}>{l}</button>
      ))}
    </div>
  );
}

export function ChipToggle({ on, children, onClick, sub }: { on: boolean; children: React.ReactNode; onClick: () => void; sub?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} className={cn("rounded-md border px-3 py-1.5 text-left text-sm transition-colors", on ? "border-brand bg-brand text-white" : "border-rule-strong bg-paper hover:border-ink")}>
      {children}
      {sub ? <span className={cn("ml-1.5 text-[11px]", on ? "text-white/70" : "text-subtle")}>{sub}</span> : null}
    </button>
  );
}
