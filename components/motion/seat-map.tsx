"use client";

import { useEffect, useState } from "react";

export type Scenario = { rank: number; safe: number; target: number; reach: number; out: number; example: { branch: string; institution: string; chance: number } | null };

const COLS = 14;
const ROWS = 6;
const N = COLS * ROWS;

/**
 * The hero's "seat hall": 84 seats coloured by the real share of JoSAA programmes that are Safe, Target or Reach
 * at three example ranks (computed from the forecast table on the server). Cycles every few seconds.
 */
export function SeatMap({ scenarios }: { scenarios: Scenario[] }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || scenarios.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % scenarios.length), 4200);
    return () => clearInterval(t);
  }, [scenarios.length]);
  const s = scenarios[i];
  if (!s) return null;
  // Every seat stands for a share of all JoSAA programmes open to this category; front rows are the most competitive.
  const total = Math.max(1, s.safe + s.target + s.reach + s.out);
  const seats = (n: number) => Math.round((n / total) * N);
  const out = seats(s.out);
  const reach = Math.max(s.reach ? 1 : 0, seats(s.reach));
  const target = Math.max(s.target ? 1 : 0, seats(s.target));
  const colour = (k: number) => {
    if (k < out) return "rgba(255,252,246,0.12)";
    if (k < out + reach) return "var(--reach)";
    if (k < out + reach + target) return "var(--accent)";
    return "var(--safe)";
  };
  // Fill from the front row (row 0 nearest the "stage") outward, like a hall.
  const order = Array.from({ length: N }, (_, k) => k);

  return (
    <div>
      <div className="mb-3 flex items-baseline justify-between">
        <div className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">JEE Main rank · OPEN</div>
        <div key={s.rank} className="display rise text-[28px] font-medium text-brand">{s.rank.toLocaleString("en-IN")}</div>
      </div>
      <div className="rounded-md bg-night px-4 pt-3 pb-4">
        <div className="mx-auto mb-3 h-1.5 w-2/3 rounded-full bg-accent/80" aria-hidden />
        <div className="mb-3 text-center font-mono text-[9.5px] uppercase tracking-[0.2em] text-cream/40">stage · most competitive seats in front</div>
        <svg viewBox={`0 0 ${COLS * 20} ${ROWS * 22}`} className="w-full" role="img" aria-label={`At rank ${s.rank}: ${s.safe} safe, ${s.target} target, ${s.reach} reach programmes`}>
          {order.map((k) => {
            const r = Math.floor(k / COLS);
            const c = k % COLS;
            const curve = Math.abs(c - (COLS - 1) / 2) * 0.9;
            return (
              <rect
                key={`${s.rank}-${k}`}
                className="seat"
                style={{ animationDelay: `${(r * COLS + c) * 9}ms` }}
                x={c * 20 + 3}
                y={r * 22 + 3 + curve}
                width={14}
                height={14}
                rx={3.5}
                fill={colour(k)}
              />
            );
          })}
        </svg>
      </div>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {([["Safe", s.safe, "text-safe"], ["Target", s.target, "text-accent-ink"], ["Reach", s.reach, "text-reach"]] as const).map(([l, v, c]) => (
          <div key={l} className="rounded-md border border-rule bg-cream/60 py-2">
            <dd key={`${s.rank}${v}`} className={`display rise text-[22px] font-medium ${c}`}>{v}</dd>
            <dt className="text-[11px] text-muted">{l} programmes</dt>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-center text-[11px] text-muted">Faded seats: programmes out of reach at this rank ({s.out}).</p>
      {s.example ? (
        <p key={`ex${s.rank}`} className="rise mt-3 text-xs leading-relaxed text-muted">
          For example: <span className="text-ink">{s.example.branch}</span> at {s.example.institution}, {Math.round(s.example.chance * 100)}% chance.
        </p>
      ) : null}
      <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
        {scenarios.map((_, k) => <span key={k} className={`h-1 rounded-full transition-all duration-500 ${k === i ? "w-6 bg-brand" : "w-2 bg-rule-strong"}`} />)}
      </div>
    </div>
  );
}
