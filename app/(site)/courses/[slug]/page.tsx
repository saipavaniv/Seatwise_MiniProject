import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { OwnershipTag } from "@/components/student/home-bits";
import { Panel, Tag } from "@/components/ui/bits";
import { courseBySlug, STREAMS } from "@/lib/courses";
import { statusLine } from "@/lib/exams";
import { examCatalog } from "@/lib/exams-server";
import { exploreColleges } from "@/lib/recommend/explore";
import { cn, titleCase } from "@/lib/utils";

type P = { params: Promise<{ slug: string }>; searchParams: Promise<{ own?: string }> };

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const c = courseBySlug((await params).slug);
  return c ? { title: `${c.name} (${c.degree}): what you study and how to get in`, description: c.about } : {};
}

export default async function CoursePage({ params, searchParams }: P) {
  const c = courseBySlug((await params).slug);
  if (!c) notFound();
  const { own } = await searchParams;
  const [catalog, colleges] = await Promise.all([examCatalog(), exploreColleges({ courses: [c.slug], ownership: own }, 10)]);
  const exams = catalog.filter((e) => e.courses.includes(c.slug));
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <nav className="font-mono text-[11px] text-subtle"><Link href="/courses" className="hover:underline">Courses</Link> / {c.group}</nav>
      <div className="mt-3 border-b border-rule pb-6">
        <h1 className="display text-[32px] font-medium leading-tight">{c.name}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
          <span>{c.degree}</span><span>·</span><span>{c.years}</span><span>·</span>
          <span>Open to {c.streams.map((s) => STREAMS.find((x) => x.key === s)?.label).join(", ")}</span>
        </div>
        <p className="mt-4 max-w-3xl text-[17px] leading-relaxed text-ink-2">{c.about}</p>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">
            <Panel title="What you will study">
              <ul className="space-y-1.5 text-sm">{c.study.map((s) => <li key={s} className="flex gap-2"><span className="text-brand">—</span>{s}</li>)}</ul>
            </Panel>
            <Panel title="Where it leads">
              <ul className="space-y-1.5 text-sm">{c.careers.map((s) => <li key={s} className="flex gap-2"><span className="text-brand">—</span>{s}</li>)}</ul>
            </Panel>
          </div>
          <div className="rounded-lg border border-rule bg-wash p-4 text-sm"><strong>Suits you if:</strong> {c.suits}</div>

          <section className="rounded-lg border border-rule bg-paper">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3">
              <h2 className="text-[15px] font-semibold">Colleges to look at</h2>
              <div className="flex gap-1 text-xs">
                {([[undefined, "All"], ["government", "Government"], ["private", "Private"]] as const).map(([k, l]) => (
                  <Link key={l} href={k ? `?own=${k}` : "?"} className={cn("rounded-md border px-2.5 py-1", own === k ? "border-ink bg-ink text-white" : "border-rule-strong hover:border-ink")}>{l}</Link>
                ))}
              </div>
            </div>
            <ul className="divide-y divide-rule">
              {colleges.map((i) => (
                <li key={i.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                  <div>
                    <Link href={`/colleges/${i.slug}`} className="text-sm font-medium hover:underline">{titleCase(i.name)}</Link>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">{i.state} <OwnershipTag o={i.ownership} /></div>
                  </div>
                  <div className="flex gap-1.5">{i.nirfRank ? <Tag tone="accent">NIRF #{i.nirfRank}</Tag> : null}{i.josaaType ? <Tag>{i.josaaType}</Tag> : null}</div>
                </li>
              ))}
            </ul>
            <div className="border-t border-rule px-4 py-2.5 text-xs text-muted">
              Best NIRF rank first. {c.family ? "For JoSAA colleges we hold real cut-offs; others are matched by the course words in their name." : "AISHE lists colleges but not their courses, so these are matched by course words in the college's name."}{" "}
              <Link href={`/colleges?course=${c.slug}${own ? `&own=${own}` : ""}`} className="link">See all, by state</Link>
            </div>
          </section>
        </div>

        <aside className="space-y-6">
          <Panel title="How to get in" pad={false}>
            <p className="px-4 pt-3 text-sm text-ink-2">{c.admission}</p>
            {exams.length ? (
              <ul className="mt-2 divide-y divide-rule border-t border-rule text-sm">
                {exams.map((e) => {
                  const st = statusLine(e.events);
                  return (
                    <li key={e.id} className="px-4 py-2.5">
                      <div className="flex items-baseline justify-between gap-2"><Link href={`/exams#${e.id}`} className="font-medium hover:underline">{e.name}</Link><span className="text-[11px] text-subtle">{e.scope}</span></div>
                      <div className="text-xs text-muted">{e.minGeneral != null ? `Needs ${e.minGeneral}% in Class 12${e.minReserved != null && e.minReserved !== e.minGeneral ? ` (${e.minReserved}% reserved)` : ""}` : "No minimum marks"}</div>
                      <div className={cn("text-xs", st.tone === "safe" ? "text-safe" : st.tone === "accent" ? "text-accent-ink" : "text-subtle")}>{st.text}</div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="px-4 pb-3 text-sm text-muted">Most colleges admit on Class 12 marks or their own test.</p>}
          </Panel>
          {c.family ? <Link href="/rank-check" className="block rounded-lg border border-rule bg-paper p-4 text-sm hover:border-ink"><strong>Have a JEE Main rank?</strong><div className="mt-1 text-muted">See your chances at every JoSAA college for {c.short}.</div></Link> : null}
          <p className="text-[11px] leading-relaxed text-subtle">Guide written by Seatwise from the national model curricula. Each college sets its own syllabus, so check the college&apos;s page before you apply.</p>
        </aside>
      </div>
    </div>
  );
}
