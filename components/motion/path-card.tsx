"use client";

import { useEffect, useState } from "react";

import { cn } from "@/lib/utils";

export type PathScenario = {
  who: string;
  marks: number;
  stream: string;
  state: string;
  course: string;
  exams: { name: string; note: string }[];
  examsTotal: number;
  colleges: number;
  government: number;
  next: string | null;
};

/**
 * Hero card: three example students from different streams, each with the real number of exams their marks
 * qualify for and colleges to look at (computed on the server from the exam catalogue and AISHE). Cycles slowly.
 */
export function PathCard({ scenarios }: { scenarios: PathScenario[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || scenarios.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % scenarios.length), 5200);
    return () => clearInterval(t);
  }, [scenarios.length]);
  const s = scenarios[i];
  if (!s) return null;
  return (
    <div className="rise relative rounded-2xl border border-rule bg-paper p-5 shadow-[0_24px_60px_-28px_rgba(34,26,22,0.35)]" style={{ animationDelay: "200ms" }}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-subtle">Example student</div>
          <div key={`w${i}`} className="rise mt-1 text-[15px] font-medium">{s.who}</div>
        </div>
        <div key={`m${i}`} className="rise text-right">
          <div className="display text-[34px] font-medium leading-none text-brand">{s.marks}%</div>
          <div className="mt-1 text-[11px] text-muted">Class 12 · {s.stream}</div>
        </div>
      </div>

      <div key={`b${i}`} className="rise mt-5 space-y-3">
        <div className="rounded-xl bg-night p-4 text-cream">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-cream/50">Exams these marks qualify for</span>
            <span className="num text-xl font-semibold text-accent">{s.examsTotal}</span>
          </div>
          <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {s.exams.map((e) => (
              <li key={e.name} className="rounded-md bg-white/[0.06] px-2.5 py-1.5">
                <div className="text-[13px] font-medium">{e.name}</div>
                <div className="text-[11px] text-cream/55">{e.note}</div>
              </li>
            ))}
          </ul>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-lg border border-rule px-3 py-2.5">
            <div className="num text-xl font-semibold text-teal">{s.colleges.toLocaleString("en-IN")}</div>
            <div className="text-[11px] text-muted">{s.course} colleges in {s.state}</div>
          </div>
          <div className="rounded-lg border border-rule px-3 py-2.5">
            <div className="num text-xl font-semibold text-teal">{s.government.toLocaleString("en-IN")}</div>
            <div className="text-[11px] text-muted">of them government or aided</div>
          </div>
        </div>
        {s.next ? <p className="text-[12px] text-muted"><span className="text-brand">Next date:</span> {s.next}</p> : null}
      </div>

      <div className="mt-4 flex justify-center gap-1.5">
        {scenarios.map((_, k) => (
          <button key={k} onClick={() => setI(k)} aria-label={`Example ${k + 1}`} className={cn("h-1.5 rounded-full transition-all", k === i ? "w-6 bg-brand" : "w-1.5 bg-rule-strong")} />
        ))}
      </div>
    </div>
  );
}
