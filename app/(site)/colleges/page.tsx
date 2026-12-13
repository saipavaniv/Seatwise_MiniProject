import type { Metadata } from "next";
import Link from "next/link";

import { StateMap } from "@/components/public/state-map";
import { OwnershipTag } from "@/components/student/home-bits";
import { Prov, Tag } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { COURSE_GROUPS, COURSES, courseBySlug } from "@/lib/courses";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { exploreWhere } from "@/lib/recommend/explore";
import { cn, fmtInt, titleCase } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Colleges and universities in India",
  description: "Explore 70,000+ Indian colleges and universities from the AISHE directory: government or private, by state and course, with NIRF ranks and JoSAA cut-offs where they apply.",
};

const PER_PAGE = 25;
type SP = Record<string, string | undefined>;

export default async function Colleges({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const course = sp.course ? courseBySlug(sp.course) : undefined;
  const base: Prisma.InstitutionWhereInput = {
    AND: [
      exploreWhere({ courses: course ? [course.slug] : [], ownership: sp.own, q: sp.q }),
      sp.type === "JOSAA" ? { josaaType: { not: null } } : sp.type ? { josaaType: sp.type } : {},
      sp.ranked ? { nirfRank: { not: null } } : {},
    ],
  };
  const where: Prisma.InstitutionWhereInput = sp.state ? { AND: [base, { state: sp.state }] } : base;
  const [total, rows, byState] = await Promise.all([
    db.institution.count({ where }),
    db.institution.findMany({
      where,
      orderBy: [{ nirfRank: { sort: "asc", nulls: "last" } }, { josaaType: { sort: "asc", nulls: "last" } }, { onSeatwise: "desc" }, { name: "asc" }],
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      select: { slug: true, name: true, city: true, district: true, state: true, category: true, ownership: true, yearEstablished: true, nirfRank: true, nirfYear: true, josaaType: true, onSeatwise: true },
    }),
    db.institution.groupBy({ by: ["state"], where: base, _count: { _all: true } }),
  ]);
  const counts = Object.fromEntries(byState.map((r) => [r.state, r._count._all]));
  const pages = Math.ceil(total / PER_PAGE);
  const qs = (patch: Record<string, string | null>) => {
    const p = new URLSearchParams(Object.entries(sp).filter(([k, v]) => v && k !== "page") as [string, string][]);
    for (const [k, v] of Object.entries(patch)) {
      if (v == null) p.delete(k);
      else p.set(k, v);
    }
    const s = p.toString();
    return s ? `/colleges?${s}` : "/colleges";
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="eyebrow">Explore</div>
      <h1 className="mt-2 display text-[30px] font-medium">Colleges and universities</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Every institution in India&apos;s AISHE directory. Filter by state, government or private, and course. Ranked and JoSAA institutions come first. <Prov kind="official" className="ml-1" /></p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[300px_1fr]">
        <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
          <div>
            <div className="mb-2 text-[13px] font-medium">Government or private</div>
            <div className="inline-flex rounded-md border border-rule-strong bg-paper p-0.5 text-sm">
              {([[null, "All"], ["government", "Government"], ["private", "Private"]] as const).map(([k, l]) => (
                <Link key={l} href={qs({ own: k })} className={cn("rounded px-3 py-1.5", (sp.own ?? null) === k ? "bg-ink text-white" : "text-ink-2 hover:bg-wash")}>{l}</Link>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-subtle">Government includes government-aided colleges. From AISHE&apos;s management type; not every institution reports one.</p>
          </div>
          <div>
            <div className="mb-2 flex items-baseline justify-between text-[13px] font-medium">State {sp.state ? <Link href={qs({ state: null })} className="text-xs font-normal text-muted hover:text-ink">Clear {sp.state}</Link> : null}</div>
            <StateMap counts={counts} selected={sp.state} href={(s) => qs({ state: s })} />
          </div>
        </aside>

        <div>
          <form className="grid gap-2 rounded-lg border border-rule bg-wash p-3 md:grid-cols-[2fr_1.3fr_1fr_auto]">
            <Input name="q" placeholder="Name, city or district" defaultValue={sp.q} aria-label="Search" />
            <Select name="course" defaultValue={sp.course ?? ""} aria-label="Course">
              <option value="">Any course</option>
              {COURSE_GROUPS.map((g) => (
                <optgroup key={g} label={g}>{COURSES.filter((c) => c.group === g).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</optgroup>
              ))}
            </Select>
            <Select name="type" defaultValue={sp.type ?? ""} aria-label="Admission route">
              <option value="">Any route</option>
              <option value="JOSAA">JoSAA (all)</option>
              <option>IIT</option>
              <option>NIT</option>
              <option>IIIT</option>
              <option value="GFTI">GFTI</option>
            </Select>
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-1.5 whitespace-nowrap text-sm"><input type="checkbox" name="ranked" value="1" defaultChecked={!!sp.ranked} className="accent-[var(--brand)]" /> NIRF</label>
              <Button type="submit">Search</Button>
            </div>
            {sp.state ? <input type="hidden" name="state" value={sp.state} /> : null}
            {sp.own ? <input type="hidden" name="own" value={sp.own} /> : null}
          </form>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
            <span><span className="num font-medium text-ink">{fmtInt(total)}</span> institutions{sp.state ? ` in ${sp.state}` : ""}{sp.own ? ` · ${sp.own}` : ""}</span>
            {course ? <span className="text-xs">Courses outside JoSAA are matched by words in the college&apos;s name. <Link href={`/courses/${course.slug}`} className="link">About {course.short}</Link></span> : null}
          </div>
          <ul className="mt-2 divide-y divide-rule border-y border-rule">
            {rows.map((r) => (
              <li key={r.slug} className="grid gap-2 py-3.5 md:grid-cols-[1fr_auto] md:items-center">
                <div>
                  <Link href={`/colleges/${r.slug}`} className="font-medium hover:underline">{titleCase(r.name)}</Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                    <span>{[r.city ? titleCase(r.city) : r.district, r.state].filter(Boolean).join(", ")} · {r.category}{r.yearEstablished ? ` · est. ${r.yearEstablished}` : ""}</span>
                    <OwnershipTag o={r.ownership} />
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.nirfRank ? <Tag tone="accent">NIRF {r.nirfYear} #{r.nirfRank}</Tag> : null}
                  {r.josaaType ? <Tag>{r.josaaType} · JoSAA</Tag> : null}
                  {r.onSeatwise ? <Tag tone="safe">On Seatwise</Tag> : null}
                </div>
              </li>
            ))}
          </ul>
          {rows.length === 0 ? <p className="py-8 text-center text-sm text-muted">Nothing matches. Try fewer filters.</p> : null}
          {pages > 1 ? (
            <div className="mt-4 flex items-center justify-between text-sm">
              {page > 1 ? <Link href={qs({ page: String(page - 1) })} className="link">Previous</Link> : <span />}
              <span className="num text-muted">Page {page} of {fmtInt(pages)}</span>
              {page < pages ? <Link href={qs({ page: String(page + 1) })} className="link">Next</Link> : <span />}
            </div>
          ) : null}
          <p className="mt-6 font-mono text-[11px] text-subtle">Source: All India Survey on Higher Education (AISHE) institution directory, Ministry of Education. NIRF ranks from nirfindia.org. Also see <Link href="/rankings" className="underline">NIRF rankings</Link> and <Link href="/cutoffs" className="underline">JoSAA cut-offs</Link>.</p>
        </div>
      </div>
    </div>
  );
}
