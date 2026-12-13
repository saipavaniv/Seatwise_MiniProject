import type { Metadata } from "next";
import Link from "next/link";

import { Prov } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/field";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { BRANCH_FAMILIES, familyOf } from "@/lib/recommend/branches";
import { fmtInt, titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "JoSAA closing ranks 2016–2024", description: "JoSAA final-round opening and closing ranks for IITs, NITs, IIITs and GFTIs, 2016 to 2024, by programme, quota, category and seat pool." };

type SP = Record<string, string | undefined>;

export default async function Cutoffs({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const year = Number(sp.year) || 2024;
  const seatType = sp.cat ?? "OPEN";
  const gender = sp.pool === "Female" ? "Female" : "Neutral";
  const where: Prisma.CutoffWhereInput = {
    year, seatType, gender, quota: { in: sp.quota ? [sp.quota] : ["AI", "OS"] },
    ...(sp.type ? { programme: { institution: { josaaType: sp.type } } } : {}),
  };
  const rows = await db.cutoff.findMany({
    where, orderBy: { closingRank: "asc" }, take: 2000,
    include: { programme: { select: { branch: true, degreeShort: true, institution: { select: { name: true, slug: true, josaaType: true } } } } },
  });
  const filtered = (sp.course ? rows.filter((r) => familyOf(r.programme.branch) === sp.course) : rows).slice(0, 300);
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="eyebrow">Joint Seat Allocation Authority</div>
      <h1 className="mt-2 display text-[30px] font-medium">JoSAA closing ranks</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Final-round opening and closing ranks, 2016 to 2024. IIT ranks are JEE Advanced ranks; all others are JEE Main ranks. <Prov kind="official" className="ml-1" /></p>
      <form className="mt-6 grid gap-2 rounded-lg border border-rule bg-wash p-3 md:grid-cols-7">
        <Select name="year" defaultValue={String(year)}>{[2024, 2023, 2022, 2021, 2020, 2019, 2018, 2017, 2016].map((y) => <option key={y}>{y}</option>)}</Select>
        <Select name="type" defaultValue={sp.type ?? ""}><option value="">All types</option>{["IIT", "NIT", "IIIT", "GFTI"].map((t) => <option key={t}>{t}</option>)}</Select>
        <Select name="course" defaultValue={sp.course ?? ""}><option value="">All courses</option>{BRANCH_FAMILIES.map((f) => <option key={f.key}>{f.key}</option>)}</Select>
        <Select name="cat" defaultValue={seatType}>{["OPEN", "EWS", "OBC-NCL", "SC", "ST", "OPEN (PwD)"].map((c) => <option key={c}>{c}</option>)}</Select>
        <Select name="pool" defaultValue={gender}><option value="Neutral">Gender-neutral</option><option value="Female">Female-only</option></Select>
        <Select name="quota" defaultValue={sp.quota ?? ""}><option value="">AI + OS</option><option value="AI">All India</option><option value="OS">Other state</option><option value="HS">Home state</option></Select>
        <Button type="submit">Show</Button>
      </form>
      <div className="mt-4 overflow-x-auto rounded-lg border border-rule">
        <table className="w-full text-sm">
          <thead><tr className="bg-wash text-left text-xs text-muted"><th className="px-3 py-2 font-medium">Institute</th><th className="px-3 py-2 font-medium">Programme</th><th className="px-3 py-2 font-medium">Quota</th><th className="px-3 py-2 text-right font-medium">Opening</th><th className="px-3 py-2 text-right font-medium">Closing</th></tr></thead>
          <tbody>
            {filtered.map((r) => (
              <tr key={r.id} className="border-t border-rule">
                <td className="px-3 py-2"><Link href={`/colleges/${r.programme.institution.slug}#cutoffs`} className="hover:underline">{titleCase(r.programme.institution.name)}</Link> <span className="font-mono text-[11px] text-subtle">{r.programme.institution.josaaType}</span></td>
                <td className="px-3 py-2">{r.programme.branch} <span className="text-xs text-muted">{r.programme.degreeShort}</span></td>
                <td className="px-3 py-2 text-xs text-muted">{r.quota}</td>
                <td className="num px-3 py-2 text-right text-muted">{fmtInt(r.openingRank)}</td>
                <td className="num px-3 py-2 text-right font-medium">{fmtInt(r.closingRank)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 font-mono text-[11px] text-subtle">Source: josaa.nic.in OR-CR archive, final round of each year. Showing up to 300 rows, lowest closing rank first.</p>
    </div>
  );
}
