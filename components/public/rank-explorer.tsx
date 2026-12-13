"use client";

import Link from "next/link";
import { Fragment, useMemo, useState } from "react";

import { BandTag } from "@/components/ui/bits";
import { track } from "@/lib/intent/client";
import { admitChance, bandOf, type Band } from "@/lib/recommend/chance";
import { cn, fmtInt } from "@/lib/utils";

export type ExplorerRow = {
  programmeId: string; institution: string; slug: string; institutionId: string; branch: string; family: string; degree: string | null; type: string | null;
  state: string; city: string | null; nirfRank: number | null; quota: string; seatType: string; pool: string; rankKind: string; rankUsed: number;
  lastClosing: number; p10: number; p90: number; sigma: number;
};

const QUOTA: Record<string, string> = { AI: "All India", HS: "Home state", OS: "Other state" };

export function RankExplorer({ rows, families }: { rows: ExplorerRow[]; families: string[] }) {
  const [factor, setFactor] = useState(1);
  const [family, setFamily] = useState("");
  const [band, setBand] = useState<Band | "">("");
  const [type, setType] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<"nirf" | "chance" | "closing">("nirf");
  const [limit, setLimit] = useState(30);

  const scored = useMemo(
    () =>
      rows
        .map((r) => {
          const rank = Math.max(1, Math.round(r.rankUsed * factor));
          const chance = admitChance(rank, r.lastClosing, r.sigma);
          return { ...r, rank, chance, band: bandOf(chance) };
        })
        .filter((r) => r.band),
    [rows, factor],
  );
  const counts = { safe: 0, target: 0, reach: 0 } as Record<Band, number>;
  for (const r of scored) counts[r.band!]++;
  const shown = scored
    .filter((r) => (!family || r.family === family) && (!band || r.band === band) && (!type || r.type === type))
    .sort((a, b) =>
      sort === "chance" ? b.chance - a.chance : sort === "closing" ? a.lastClosing - b.lastClosing : (a.nirfRank ?? 999) - (b.nirfRank ?? 999) || a.lastClosing - b.lastClosing,
    );
  const total = shown.length;

  return (
    <div>
      {/* Rank-to-seat simulator */}
      <div className="rounded-xl border border-rule bg-paper p-5 shadow-[0_12px_40px_-24px_rgba(92,20,33,0.35)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="display text-xl font-medium">Rank-to-seat simulator</div>
            <div className="text-xs text-muted">Move the slider to see what a better or worse rank would change.</div>
          </div>
          <div className="display text-lg text-brand">
            {factor === 1 ? "Your rank" : factor < 1 ? `${Math.round((1 - factor) * 100)}% better` : `${Math.round((factor - 1) * 100)}% worse`}
          </div>
        </div>
        <input
          type="range" min={0.5} max={1.5} step={0.05} value={factor}
          onChange={(e) => setFactor(Number(e.target.value))}
          onMouseUp={() => track("predict")}
          className="mt-3 w-full accent-[var(--brand)]"
          aria-label="Rank change"
        />
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          {(["safe", "target", "reach"] as Band[]).map((b) => (
            <button key={b} onClick={() => setBand(band === b ? "" : b)} className={cn("rounded-md border bg-paper px-3 py-2 text-left", band === b ? "border-brand ring-1 ring-brand" : "border-rule")}>
              <BandTag band={b} />
              <div className={cn("display mt-1 text-[30px] font-medium leading-none", b === "safe" ? "text-safe" : b === "target" ? "text-accent-ink" : "text-reach")}>{counts[b]}</div>
              <div className="text-[11px] text-muted">programmes</div>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <select className="h-9 rounded-md border border-rule-strong bg-paper pl-2 pr-1 text-sm" value={family} onChange={(e) => { setFamily(e.target.value); if (e.target.value) track("filter", { branch: e.target.value }); }}>
          <option value="">All courses</option>
          {families.map((f) => <option key={f}>{f}</option>)}
        </select>
        <select className="h-9 rounded-md border border-rule-strong bg-paper pl-2 pr-1 text-sm" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All institute types</option>
          {["IIT", "NIT", "IIIT", "GFTI"].map((t) => <option key={t}>{t}</option>)}
        </select>
        <select className="h-9 rounded-md border border-rule-strong bg-paper pl-2 pr-1 text-sm" value={sort} onChange={(e) => setSort(e.target.value as "nirf" | "chance" | "closing")}>
          <option value="nirf">Sort: NIRF rank</option>
          <option value="closing">Sort: most competitive first</option>
          <option value="chance">Sort: highest chance first</option>
        </select>
        <span className="ml-auto self-center text-xs text-muted">{total} programmes</span>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-rule">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-wash text-left text-xs text-muted">
              <th className="px-3 py-2 font-medium">Programme</th>
              <th className="px-3 py-2 font-medium">Seat</th>
              <th className="px-3 py-2 font-medium text-right">Closing 2024</th>
              <th className="px-3 py-2 font-medium text-right">2025 band</th>
              <th className="px-3 py-2 font-medium text-right">Chance</th>
              <th className="px-3 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {shown.slice(0, limit).map((r) => (
              <Fragment key={r.programmeId}>
                <tr className="border-t border-rule align-top">
                  <td className="px-3 py-2.5">
                    <div className="font-medium">{r.branch}{r.degree && r.degree !== "B.Tech" ? <span className="ml-1.5 text-xs font-normal text-muted">{r.degree}</span> : null}</div>
                    <div className="text-xs text-muted">
                      <Link href={`/colleges/${r.slug}`} className="hover:underline">{r.institution}</Link>
                      {r.nirfRank ? <span className="ml-1.5 font-mono">NIRF {r.nirfRank}</span> : null}
                    </div>
                  </td>
                  <td className="px-3 py-2.5 text-xs text-muted whitespace-nowrap">{QUOTA[r.quota]} · {r.seatType}{r.pool === "Female" ? " · F" : ""}</td>
                  <td className="num px-3 py-2.5 text-right">{fmtInt(r.lastClosing)}</td>
                  <td className="num px-3 py-2.5 text-right text-muted whitespace-nowrap">{fmtInt(r.p10)}–{fmtInt(r.p90)}</td>
                  <td className="num px-3 py-2.5 text-right font-semibold">{Math.round(r.chance * 100)}%</td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <BandTag band={r.band!} />
                    <button className="ml-2 text-xs text-muted underline underline-offset-2" onClick={() => setOpen(open === r.programmeId ? null : r.programmeId)}>Why?</button>
                  </td>
                </tr>
                {open === r.programmeId ? (
                  <tr className="bg-wash">
                    <td colSpan={6} className="px-3 py-3 text-xs leading-relaxed text-ink-2">
                      <strong>{r.institution}, {r.branch}</strong>{r.degree ? ` (${r.degree})` : ""}. Seats in the {QUOTA[r.quota]} quota for {r.seatType}
                      {r.pool === "Female" ? " in the female-only pool" : ""} closed at rank <strong>{fmtInt(r.lastClosing)}</strong> in the 2024 final round
                      (JoSAA). Cut-offs at this programme typically move enough that we expect the 2025 closing rank between {fmtInt(r.p10)} and {fmtInt(r.p90)} (80% range).
                      Using your {r.rankKind} of <strong>{fmtInt(r.rank)}</strong>, the chance that the closing rank lands at or above it is <strong>{Math.round(r.chance * 100)}%</strong>.{" "}
                      <Link href={`/colleges/${r.slug}#cutoffs`} className="underline">See every year</Link>
                    </td>
                  </tr>
                ) : null}
              </Fragment>
            ))}
          </tbody>
        </table>
        {total > limit ? (
          <button onClick={() => setLimit((l) => l + 30)} className="w-full border-t border-rule bg-wash py-2.5 text-sm hover:bg-wash-2">
            Show 30 more of {total - limit}
          </button>
        ) : null}
      </div>
    </div>
  );
}
