import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ParamBars, RankTrend } from "@/components/charts/charts";
import { SaveButton, TrackedLink } from "@/components/public/save-button";
import { Panel, Prov, SourceLine, Tag } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { optionalUser } from "@/lib/auth/guards";
import { BRAND, siteUrl } from "@/lib/brand";
import { db } from "@/lib/db";
import { recordIntent } from "@/lib/intent/server";
import { familyOf } from "@/lib/recommend/branches";
import { examCatalog } from "@/lib/exams-server";
import { statusLine } from "@/lib/exams";
import { routesFor } from "@/lib/routes";
import { OwnershipTag } from "@/components/student/home-bits";
import { fmtInr, fmtInt, titleCase } from "@/lib/utils";

type P = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  return db.institution.findUnique({
    where: { slug },
    include: {
      nirf: { orderBy: { year: "asc" } },
      programmes: {
        orderBy: [{ source: "asc" }, { branch: "asc" }],
        include: {
          cutoffs: { where: { seatType: "OPEN", gender: "Neutral", quota: { in: ["AI", "OS"] }, year: { gte: 2016 } }, orderBy: { year: "asc" } },
          forecasts: { where: { seatType: "OPEN", gender: "Neutral", quota: { in: ["AI", "OS"] } } },
        },
      },
    },
  });
}

export async function generateMetadata({ params }: P): Promise<Metadata> {
  const inst = await db.institution.findUnique({ where: { slug: (await params).slug }, select: { name: true, city: true, state: true, nirfRank: true, nirfYear: true, josaaType: true } });
  if (!inst) return {};
  const name = titleCase(inst.name);
  const bits = [inst.nirfRank ? `NIRF ${inst.nirfYear} rank ${inst.nirfRank}` : null, inst.josaaType ? "JoSAA cut-offs 2016–2024" : null].filter(Boolean).join(", ");
  return {
    title: `${name}${inst.city ? `, ${titleCase(inst.city)}` : ""}`,
    description: `${name}, ${inst.state}. ${bits ? bits + ". " : ""}Official facts from AISHE, NIRF and JoSAA on ${BRAND.name}.`,
    alternates: { canonical: `/colleges/${(await params).slug}` },
  };
}

const YEARS = [2020, 2021, 2022, 2023, 2024];

export default async function College({ params }: P) {
  const { slug } = await params;
  const inst = await load(slug);
  if (!inst) notFound();
  const user = await optionalUser();
  await recordIntent("view_college", { userId: user?.id, institutionId: inst.id, state: inst.state }).catch(() => false);
  const saved = user?.role === "student" ? !!(await db.savedCollege.findUnique({ where: { userId_institutionId: { userId: user.id, institutionId: inst.id } } })) : false;
  const [affiliated, university] = await Promise.all([
    inst.category === "University" ? db.institution.count({ where: { universityCode: inst.aisheCode } }) : Promise.resolve(0),
    inst.universityCode ? db.institution.findUnique({ where: { aisheCode: inst.universityCode }, select: { slug: true, name: true } }) : Promise.resolve(null),
  ]);

  const name = titleCase(inst.name);
  const catalog = await examCatalog();
  const routes = routesFor(inst).map((r) => ({ ...r, exam: catalog.find((e) => e.id === r.exam) })).filter((r) => r.exam);
  const latest = inst.nirf.at(-1);
  const josaa = inst.programmes.filter((p) => p.source === "josaa" && p.cutoffs.some((c) => c.year >= 2020));
  const own = inst.programmes.filter((p) => p.source === "institution" || p.annualFeeInr || p.seats);
  const headline = josaa.find((p) => /computer science and engineering/i.test(p.branch) && p.cutoffs.length >= 4) ?? josaa.find((p) => p.cutoffs.length >= 4);
  const website = inst.website && /\./.test(inst.website) ? (inst.website.startsWith("http") ? inst.website : `https://${inst.website}`) : null;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollegeOrUniversity",
    name,
    url: `${siteUrl()}/colleges/${slug}`,
    ...(website ? { sameAs: website } : {}),
    address: { "@type": "PostalAddress", addressLocality: inst.city ?? inst.district ?? undefined, addressRegion: inst.state, addressCountry: "IN" },
    ...(inst.yearEstablished ? { foundingDate: String(inst.yearEstablished) } : {}),
    identifier: { "@type": "PropertyValue", propertyID: "AISHE", value: inst.aisheCode },
  };

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <nav className="font-mono text-[11px] text-subtle"><Link href="/colleges" className="hover:underline">Colleges</Link> / {inst.state}</nav>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-6 border-b border-rule pb-6">
        <div className="max-w-3xl">
          <h1 className="display text-[30px] font-medium leading-tight">{name}</h1>
          <div className="mt-2 text-sm text-muted">
            {[inst.city ? titleCase(inst.city) : inst.district, inst.state].filter(Boolean).join(", ")} · {inst.category}
            {inst.management ? ` · ${inst.management}` : ""}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {latest ? <Tag tone="accent">NIRF {latest.year} Overall #{latest.rank}</Tag> : null}
            <OwnershipTag o={inst.ownership} />
            {inst.josaaType ? <Tag>{inst.josaaType} · admits through JoSAA</Tag> : null}
            {inst.onSeatwise ? <Tag tone="safe">Admissions team on Seatwise</Tag> : null}
          </div>
        </div>
        <div className="flex gap-2">
          {user?.role === "student" ? <SaveButton institutionId={inst.id} saved={saved} state={inst.state} /> : null}
          {!user ? <ButtonLink href={`/signin?intent=college&college=${inst.aisheCode}`} variant="secondary" size="sm">Work here? Claim this page</ButtonLink> : null}
        </div>
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {inst.nirf.length ? (
            <Panel title="NIRF Overall ranking" action={<Prov kind="official" />}>
              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <div className="text-xs text-muted mb-1">Rank by year (lower is better)</div>
                  <RankTrend data={inst.nirf.map((n) => ({ year: n.year, value: n.rank }))} />
                </div>
                {latest ? (
                  <div>
                    <div className="text-xs text-muted mb-1">{latest.year} parameter scores (out of 100) · total {latest.score.toFixed(2)}</div>
                    <ParamBars
                      data={[
                        { name: "Teaching, learning", value: latest.tlr ?? 0 },
                        { name: "Research, practice", value: latest.rpc ?? 0 },
                        { name: "Graduation outcomes", value: latest.go ?? 0 },
                        { name: "Outreach, inclusivity", value: latest.oi ?? 0 },
                        { name: "Perception", value: latest.perception ?? 0 },
                      ]}
                    />
                  </div>
                ) : null}
              </div>
              <SourceLine>NIRF Overall category, {inst.nirf[0]!.year}–{latest!.year}, nirfindia.org. NIRF publishes ranks for the top 100 in this category; years without a row mean the institution was not in that list.</SourceLine>
            </Panel>
          ) : null}

          {josaa.length ? (
            <section id="cutoffs" className="rounded-lg border border-rule">
              <header className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
                <h2 className="text-sm font-semibold">JoSAA closing ranks · OPEN, gender-neutral</h2>
                <div className="flex gap-1.5"><Prov kind="official" /><Prov kind="forecast" /></div>
              </header>
              {headline ? (
                <div className="border-b border-rule px-4 py-4">
                  <div className="text-xs text-muted mb-1">{headline.branch}: final-round closing rank by year</div>
                  <RankTrend data={headline.cutoffs.filter((c) => c.quota === (headline.cutoffs.some((x) => x.quota === "AI") ? "AI" : "OS")).map((c) => ({ year: c.year, value: c.closingRank }))} label="Closing rank" />
                </div>
              ) : null}
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-wash text-left text-xs text-muted">
                      <th className="px-4 py-2 font-medium">Programme</th>
                      <th className="px-2 py-2 font-medium">Quota</th>
                      {YEARS.map((y) => <th key={y} className="px-2 py-2 font-medium text-right">{y}</th>)}
                      <th className="px-4 py-2 font-medium text-right">2025 band</th>
                    </tr>
                  </thead>
                  <tbody>
                    {josaa.map((p) => {
                      const quota = p.cutoffs.some((c) => c.quota === "AI") ? "AI" : "OS";
                      const by = new Map(p.cutoffs.filter((c) => c.quota === quota).map((c) => [c.year, c.closingRank]));
                      const f = p.forecasts.find((x) => x.quota === quota);
                      return (
                        <tr key={p.id} className="border-t border-rule">
                          <td className="px-4 py-2.5">
                            <div>{p.branch}</div>
                            <div className="text-xs text-muted">{p.degreeShort}{p.durationYears ? ` · ${p.durationYears} years` : ""}</div>
                          </td>
                          <td className="px-2 py-2.5 text-xs text-muted whitespace-nowrap">{quota === "AI" ? "All India" : "Other state"}</td>
                          {YEARS.map((y) => <td key={y} className="num px-2 py-2.5 text-right">{by.has(y) ? fmtInt(by.get(y)) : <span className="text-subtle">—</span>}</td>)}
                          <td className="num px-4 py-2.5 text-right text-muted whitespace-nowrap">{f ? `${fmtInt(f.p10)}–${fmtInt(f.p90)}` : "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-4 pb-3">
                <SourceLine>JoSAA final-round opening and closing ranks (josaa.nic.in). {inst.josaaType === "IIT" ? "IIT ranks are JEE Advanced ranks." : "Ranks are JEE Main CRL ranks."} 2025 band: Seatwise forecast, 80% range.</SourceLine>
              </div>
            </section>
          ) : null}

          {own.length ? (
            <Panel title="Programmes, fees and scholarships" action={<Prov kind="college" />} pad={false}>
              <table className="w-full text-sm">
                <thead><tr className="bg-wash text-left text-xs text-muted"><th className="px-4 py-2 font-medium">Programme</th><th className="px-4 py-2 font-medium text-right">Seats</th><th className="px-4 py-2 font-medium text-right">Annual fee</th><th className="px-4 py-2 font-medium">Scholarships</th></tr></thead>
                <tbody>
                  {own.map((p) => (
                    <tr key={p.id} className="border-t border-rule">
                      <td className="px-4 py-2.5">{p.branch} <span className="text-xs text-muted">{familyOf(p.branch)}</span></td>
                      <td className="num px-4 py-2.5 text-right">{fmtInt(p.seats)}</td>
                      <td className="num px-4 py-2.5 text-right">{fmtInr(p.annualFeeInr)}</td>
                      <td className="px-4 py-2.5 text-xs text-muted">{p.scholarshipNote ?? "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="px-4 pb-3"><SourceLine>Entered by the college&apos;s verified admissions team on Seatwise. Check the college&apos;s official notice before paying.</SourceLine></div>
            </Panel>
          ) : null}

          {!inst.nirf.length && !josaa.length ? (
            <Panel title="What we know">
              <p className="text-sm text-ink-2 leading-relaxed">
                {name} is listed in the AISHE directory. It does not appear in the NIRF Overall top list (2017–2025) and does not admit through JoSAA, so we do
                not show rankings or cut-offs for it. {inst.onSeatwise ? "Its admissions team is on Seatwise and can make offers to students." : "If you work here, claim this page to add programmes, fees and scholarships."}
              </p>
            </Panel>
          ) : null}
        </div>

        <aside className="space-y-6">
          <Panel title="How to get in" pad={false}>
            {routes.length ? (
              <ul className="divide-y divide-rule text-sm">
                {routes.map((r) => {
                  const st = statusLine(r.exam!.events);
                  return (
                    <li key={r.exam!.id} className="px-4 py-3">
                      <Link href={`/exams#${r.exam!.id}`} className="font-medium hover:underline">{r.exam!.name}</Link>
                      <div className="text-xs text-muted">{r.why}</div>
                      <div className={`mt-0.5 text-xs ${st.tone === "safe" ? "text-safe" : st.tone === "accent" ? "text-accent-ink" : "text-subtle"}`}>{st.text}</div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="px-4 py-3 text-sm text-muted">We do not have this college&apos;s admission route on record. Most colleges admit through their state&apos;s entrance test or on Class 12 marks; check {website ? <a href={website} className="link" target="_blank" rel="noreferrer">their website</a> : "their website"}.</p>
            )}
            <div className="border-t border-rule px-4 py-2.5 text-xs"><Link href="/exams" className="link">All entrance exams and dates</Link></div>
          </Panel>
          <Panel title="Facts" action={<Prov kind="official" />} pad={false}>
            <dl className="divide-y divide-rule text-sm">
              {[
                ["AISHE code", inst.aisheCode.startsWith("JOSAA-") ? "Not matched" : inst.aisheCode],
                ["Type", inst.collegeType ?? inst.universityType ?? inst.category],
                ["Management", inst.management],
                ["Established", inst.yearEstablished],
                ["Location", inst.urbanRural],
                ["District", inst.district],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k as string} className="flex justify-between gap-4 px-4 py-2.5">
                    <dt className="text-muted">{k}</dt>
                    <dd className="text-right">{String(v)}</dd>
                  </div>
                ))}
              {university ? (
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted">Affiliated to</dt>
                  <dd className="text-right"><Link href={`/colleges/${university.slug}`} className="link">{titleCase(university.name)}</Link></dd>
                </div>
              ) : null}
              {affiliated ? (
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted">Affiliated colleges</dt>
                  <dd className="num text-right">{fmtInt(affiliated)}</dd>
                </div>
              ) : null}
              {website ? (
                <div className="flex justify-between gap-4 px-4 py-2.5">
                  <dt className="text-muted">Website</dt>
                  <dd className="truncate text-right"><TrackedLink href={website} institutionId={inst.id}>{website.replace(/^https?:\/\//, "").replace(/\/$/, "")}</TrackedLink></dd>
                </div>
              ) : null}
            </dl>
            <div className="px-4 pb-3"><SourceLine>AISHE institution directory.</SourceLine></div>
          </Panel>
          {josaa.length ? (
            <div className="rounded-lg border border-rule bg-wash p-4 text-sm">
              <div className="font-semibold">Could your rank get you in?</div>
              <p className="mt-1 text-muted">Check every programme here against your JEE rank.</p>
              <ButtonLink href="/rank-check" size="sm" className="mt-3">Open rank check</ButtonLink>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
