import type { Metadata } from "next";
import Link from "next/link";

import { Prov } from "@/components/ui/bits";
import { db } from "@/lib/db";
import { titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "NIRF Overall rankings 2017–2025", description: "Every NIRF Overall ranking from 2017 to 2025, with the five parameter scores, from nirfindia.org." };

const YEARS = [2025, 2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017];

export default async function Rankings({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  const { year: y } = await searchParams;
  const year = YEARS.includes(Number(y)) ? Number(y) : 2025;
  const rows = await db.nirfRank.findMany({ where: { year }, orderBy: { rank: "asc" }, include: { institution: { select: { slug: true } } } });
  const prev = new Map((await db.nirfRank.findMany({ where: { year: year - 1 }, select: { aisheCode: true, rank: true } })).map((r) => [r.aisheCode, r.rank]));
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="eyebrow">National Institutional Ranking Framework</div>
      <h1 className="mt-2 display text-[30px] font-medium">NIRF Overall {year}</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Published by the Ministry of Education. Scores out of 100 for teaching and learning (TLR), research (RP), graduation outcomes (GO), outreach and inclusivity (OI) and perception (PR). <Prov kind="official" className="ml-1" /></p>
      <div className="mt-5 flex flex-wrap gap-1">
        {YEARS.map((yr) => <Link key={yr} href={`?year=${yr}`} className={`rounded-md border px-3 py-1.5 text-sm ${yr === year ? "border-brand bg-brand text-white" : "border-rule-strong hover:border-ink"}`}>{yr}</Link>)}
      </div>
      <div className="mt-5 overflow-x-auto rounded-lg border border-rule">
        <table className="w-full text-sm">
          <thead><tr className="bg-wash text-left text-xs text-muted">
            <th className="px-3 py-2 font-medium">Rank</th><th className="px-3 py-2 font-medium">Institution</th><th className="px-3 py-2 font-medium">State</th>
            <th className="px-3 py-2 text-right font-medium">Score</th>{["TLR", "RP", "GO", "OI", "PR"].map((h) => <th key={h} className="px-3 py-2 text-right font-medium">{h}</th>)}<th className="px-3 py-2 text-right font-medium">{year - 1}</th>
          </tr></thead>
          <tbody>
            {rows.map((r) => {
              const p = r.aisheCode ? prev.get(r.aisheCode) : undefined;
              return (
                <tr key={r.id} className="border-t border-rule">
                  <td className="num px-3 py-2 font-semibold">{r.rank}</td>
                  <td className="px-3 py-2">{r.institution ? <Link href={`/colleges/${r.institution.slug}`} className="hover:underline">{titleCase(r.name)}</Link> : titleCase(r.name)}</td>
                  <td className="px-3 py-2 text-muted">{r.state}</td>
                  <td className="num px-3 py-2 text-right font-medium">{r.score.toFixed(2)}</td>
                  {[r.tlr, r.rpc, r.go, r.oi, r.perception].map((v, i) => <td key={i} className="num px-3 py-2 text-right text-muted">{v?.toFixed(1) ?? "—"}</td>)}
                  <td className="num px-3 py-2 text-right">{p ? <span className={p > r.rank ? "text-safe" : p < r.rank ? "text-danger" : "text-muted"}>{p}</span> : <span className="text-subtle">new</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 font-mono text-[11px] text-subtle">Source: nirfindia.org, Overall category, via the Krishnakd24/NIRF-Rankings-Trends dataset. Linked to AISHE codes for {rows.filter((r) => r.institution).length} of {rows.length} rows.</p>
    </div>
  );
}
