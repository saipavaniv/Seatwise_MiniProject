import Link from "next/link";
import { redirect } from "next/navigation";

import { resendGuardianLink } from "@/app/actions/student";
import { ScoreRing } from "@/components/motion/score-ring";
import { Journey, NextStep, OwnershipTag } from "@/components/student/home-bits";
import { OfferWallet, type WalletOffer } from "@/components/student/offer-wallet";
import { BandTag, Notice, Panel, Prov, Tag } from "@/components/ui/bits";
import { Input } from "@/components/ui/field";
import { requireRole } from "@/lib/auth/guards";
import { courseBySlug } from "@/lib/courses";
import { db } from "@/lib/db";
import { emailConfigured } from "@/lib/email";
import { eligibility, eventsFor, fmtWindow, statusLine, timeline } from "@/lib/exams";
import { examCatalog } from "@/lib/exams-server";
import { guide } from "@/lib/guide";
import { intentFor } from "@/lib/intent/server";
import { exploreColleges } from "@/lib/recommend/explore";
import { matchesFor, topFive, type Match } from "@/lib/recommend/match";
import type { ScoreBreakdown } from "@/lib/score";
import { cn, daysAgo, fmtInt, titleCase } from "@/lib/utils";

type SP = { welcome?: string; q?: string; own?: string; course?: string; guardian?: string };

export default async function StudentHome({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireRole("student", "/me");
  const q = await searchParams;
  await db.offer.updateMany({ where: { studentId: user.id, status: { in: ["SENT", "SEEN"] }, expiresAt: { lt: new Date() } }, data: { status: "EXPIRED" } });
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id }, include: { exams: true } });
  if (!sp?.onboardedAt) redirect("/onboarding/student");
  const own = (["any", "government", "private"].includes(q.own ?? "") ? q.own : sp.ownershipPref) as "any" | "government" | "private";
  const search = q.q?.trim() || null;
  // One tab per chosen course, so mixed interests (say CSE, Biotech and Economics) are never blended into one list.
  const tab = sp.courses.includes(q.course ?? "") ? q.course! : (sp.courses[0] ?? null);
  const tabCourse = tab ? courseBySlug(tab) : undefined;

  const [catalog, intent, offerRows, offersEver, saved] = await Promise.all([
    examCatalog(),
    intentFor({ userId: user.id }),
    db.offer.findMany({
      where: { studentId: user.id, OR: [{ status: { in: ["SENT", "SEEN"] } }, { respondedAt: { gte: daysAgo(30) } }] },
      orderBy: [{ expiresAt: "asc" }],
      include: {
        institution: { select: { id: true, name: true, slug: true, state: true, nirfRank: true, josaaType: true } },
        programme: { select: { branch: true, degreeShort: true, forecasts: { where: { seatType: "OPEN", gender: "Neutral" }, select: { lastClosing: true }, take: 1 } } },
      },
    }),
    db.offer.count({ where: { studentId: user.id } }),
    db.savedCollege.findMany({ where: { userId: user.id }, include: { institution: { select: { name: true, slug: true, state: true, nirfRank: true, ownership: true } } }, take: 8 }),
  ]);

  const openOffers = offerRows.filter((o) => o.status === "SENT" || o.status === "SEEN").length;
  const g = guide({
    isMinor: sp.isMinor, guardianApproved: !!sp.guardianApprovedAt, guardianEmail: sp.guardianEmail, guardianSentAt: sp.guardianLinkSentAt, emailReady: emailConfigured(), discoverable: sp.discoverable,
    visibleSince: sp.onboardedAt, class12Percent: sp.class12Percent, stream: sp.stream, category: sp.category, homeState: sp.homeState,
    courses: sp.courses, chosen: sp.exams.map((e) => ({ examId: e.examId, status: e.status, score: e.score })), catalog, openOffers, offersEver,
  });

  const hasJee = !!(sp.jeeMainRank || sp.jeeAdvancedRank);
  const matches = hasJee ? await matchesFor({ rankMain: sp.jeeMainRank, categoryRank: sp.categoryRank, rankAdvanced: sp.jeeAdvancedRank, category: sp.category, gender: sp.gender, homeState: sp.homeState }) : [];
  const top = hasJee ? topFive(tabCourse?.family ? matches.filter((m) => m.family === tabCourse.family) : matches, { branches: tabCourse?.family ? [tabCourse.family] : sp.branches, states: sp.states }, intent.branches.map((b) => b.key)) : [];
  const bestByInst = new Map<string, Match>();
  for (const m of matches) {
    const cur = bestByInst.get(m.institutionId);
    const pref = (x: Match) => (sp.branches.includes(x.family) ? 1 : 0);
    if (!cur || pref(m) > pref(cur) || (pref(m) === pref(cur) && m.chance > cur.chance)) bestByInst.set(m.institutionId, m);
  }
  const jeeRule = catalog.find((e) => e.id === "jee-main");
  const josaaMarks = jeeRule ? eligibility(jeeRule, sp) : null;
  const colleges = await exploreColleges(search ? { q: search, ownership: own } : { courses: tab ? [tab] : [], states: sp.states.length ? sp.states : sp.homeState ? [sp.homeState] : [], ownership: own }, search ? 15 : 10);

  const wallet: WalletOffer[] = offerRows.map((o) => ({
    id: o.id, kind: o.kind, status: o.status, message: o.message, scholarshipInr: o.scholarshipInr, netFeeInr: o.netFeeInr,
    createdAt: o.createdAt.toISOString(), expiresAt: o.expiresAt.toISOString(), institution: { ...o.institution, name: titleCase(o.institution.name) },
    programme: o.programme ? { branch: o.programme.branch, degreeShort: o.programme.degreeShort, lastClosing: o.programme.forecasts[0]?.lastClosing ?? null } : null,
  }));
  const score = sp.scoreBreakdown as ScoreBreakdown | null;
  const firstName = user.name?.split(" ")[0];
  const byId = new Map(catalog.map((e) => [e.id, e]));
  const courseNames = sp.courses.map((c) => courseBySlug(c)?.short).filter(Boolean);
  const ownHref = (o: string) => `/me?${new URLSearchParams({ ...(search ? { q: search } : {}), ...(tab ? { course: tab } : {}), own: o })}#colleges`;
  const tabHref = (c: string) => `/me?${new URLSearchParams({ course: c, ...(q.own ? { own: q.own } : {}) })}#colleges`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="eyebrow">Home</div>
          <h1 className="display mt-1 text-[28px] font-medium">{firstName ? `Hi ${firstName}` : "Your home"}</h1>
        </div>
        <div className="text-right text-xs text-muted">Only you can see this page.</div>
      </div>

      {q.welcome ? <Notice tone="safe" title="You are set up">{sp.discoverable ? "Colleges can now find your anonymous profile. Everything you need is on this one page." : "Your profile is private. Turn on discovery whenever you want colleges to reach you."}</Notice> : null}

      <Journey steps={g.steps} />
      <NextStep
        action={g.next}
        extra={g.next.cta?.href === "#guardian" ? (
          <form action={resendGuardianLink} id="guardian" className="mt-2 flex flex-wrap items-center gap-3">
            <button className="text-sm underline underline-offset-2">Send the approval email again</button>
            <Link href="/me/privacy#guardian" className="text-sm text-muted underline underline-offset-2">Change their email</Link>
            {q.guardian === "sent" ? <span className="text-xs text-safe" role="status">Sent. The link goes only to your parent.</span> : q.guardian === "unsent" ? <span className="text-xs text-danger" role="status">Could not send the email. Check the address, or contact support.</span> : q.guardian === "wait" ? <span className="text-xs text-muted" role="status">Already sent a few minutes ago. Ask them to check spam.</span> : null}
          </form>
        ) : null}
      />

      {wallet.length ? (
        <section id="offers" className="scroll-mt-20">
          <h2 className="mb-3 text-lg font-semibold">Shortlists and offers {openOffers ? <span className="num ml-1 rounded-full bg-brand px-2 py-0.5 text-xs text-white">{openOffers} open</span> : null}</h2>
          <OfferWallet offers={wallet} defaultFields={sp.shareFields} />
        </section>
      ) : null}

      {g.planB ? (
        <section className="rounded-xl border border-accent/40 bg-accent-wash/60 p-5 md:p-6">
          <div className="font-mono text-[11px] uppercase tracking-wider text-accent-ink">Plan B</div>
          <h2 className="display mt-1 text-[21px] font-medium">{g.planB.title}</h2>
          <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-ink-2">
            {g.planB.points.map((p) => <li key={p} className="flex gap-2"><span className="text-accent-ink">•</span><span>{p}</span></li>)}
          </ul>
          {g.planB.exams.length ? (
            <div className="mt-4 grid gap-2 md:grid-cols-2">
              {g.planB.exams.map((e) => (
                <div key={e.id} className="rounded-lg border border-rule bg-paper p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <Link href={`/exams#${e.id}`} className="font-medium hover:underline">{e.name}</Link>
                    <span className="text-[11px] text-muted">{e.scope}</span>
                  </div>
                  <div className="mt-0.5 text-xs text-safe">{e.why}</div>
                  <div className="text-xs text-muted">{e.when}</div>
                </div>
              ))}
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          {top.length ? (
            <Panel title={`Your JoSAA chances${tabCourse?.family ? ` · ${tabCourse.short}` : ""}`} action={<span className="text-xs text-muted">From official closing ranks · never paid</span>} pad={false}>
              {josaaMarks?.state === "below" ? (
                <p className="border-b border-rule bg-danger-wash px-4 py-2.5 text-sm text-danger">
                  These chances are by rank only. To take an NIT, IIIT, GFTI or IIT seat you need {josaaMarks.need}% in Class 12, or to be in your board&apos;s top 20 percentile. With {sp.class12Percent}% you would need the top-20-percentile route; check your board&apos;s cut-off before counting on these.
                </p>
              ) : null}
              <ol className="divide-y divide-rule">
                {top.map((m) => (
                  <li key={m.programmeId} className={cn("grid grid-cols-[1fr_auto] items-center gap-4 border-l-[3px] px-4 py-3", m.band === "safe" ? "border-l-safe" : m.band === "target" ? "border-l-accent" : "border-l-reach")}>
                    <div className="min-w-0">
                      <div className="font-medium">{m.branch}</div>
                      <div className="truncate text-sm text-muted"><Link href={`/colleges/${m.slug}`} className="hover:underline">{titleCase(m.institution)}</Link>{m.nirfRank ? <span className="ml-2 font-mono text-xs">NIRF {m.nirfRank}</span> : null}</div>
                    </div>
                    <div className="flex items-center gap-2"><span className="num text-lg font-semibold">{Math.round(m.chance * 100)}%</span>{m.band ? <BandTag band={m.band} /> : null}</div>
                  </li>
                ))}
              </ol>
              <div className="border-t border-rule px-4 py-2.5 text-sm"><Link href={`/rank-check?rank=${sp.jeeMainRank ?? ""}&cat=${sp.category}&pool=${sp.gender}&state=${encodeURIComponent(sp.homeState ?? "")}${sp.categoryRank ? `&crank=${sp.categoryRank}` : ""}${sp.jeeAdvancedRank ? `&adv=${sp.jeeAdvancedRank}` : ""}`} className="link">See all {fmtInt(matches.filter((m) => m.band).length)} JoSAA options</Link> <Prov kind="forecast" className="ml-1" /></div>
            </Panel>
          ) : null}

          <section id="colleges" className="scroll-mt-20 rounded-lg border border-rule bg-paper">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-rule px-4 py-3">
              <h2 className="text-[15px] font-semibold">{search ? `Results for “${search}”` : `Colleges to look at${tabCourse ? `: ${tabCourse.short}` : ""}`}</h2>
              <div className="flex gap-1 text-xs">
                {(["any", "government", "private"] as const).map((o) => (
                  <Link key={o} href={ownHref(o)} className={cn("rounded-md border px-2.5 py-1", own === o ? "border-ink bg-ink text-white" : "border-rule-strong hover:border-ink")}>{o === "any" ? "All" : o === "government" ? "Government" : "Private"}</Link>
                ))}
              </div>
            </div>
            {sp.courses.length > 1 && !search ? (
              <div className="flex flex-wrap gap-1.5 border-b border-rule px-4 py-2.5" role="tablist" aria-label="Your courses">
                {sp.courses.map((c, i) => (
                  <Link key={c} href={tabHref(c)} role="tab" aria-selected={tab === c} className={cn("rounded-full border px-3 py-1 text-xs", tab === c ? "border-brand bg-brand text-white" : "border-rule-strong hover:border-ink")}>
                    {courseBySlug(c)?.name ?? c}{i === 0 ? " · main" : ""}
                  </Link>
                ))}
              </div>
            ) : null}
            <form action="/me#colleges" className="flex gap-2 border-b border-rule px-4 py-3">
              <Input name="q" defaultValue={search ?? ""} placeholder="Search any college or university by name or city" aria-label="Search colleges" />
              {own !== sp.ownershipPref ? <input type="hidden" name="own" value={own} /> : null}
              <button className="h-10 shrink-0 rounded-md bg-ink px-4 text-sm text-white">Search</button>
              {search ? <Link href="/me#colleges" className="flex h-10 items-center px-2 text-sm text-muted hover:text-ink">Clear</Link> : null}
            </form>
            {colleges.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted">No colleges match. Try another name, or switch to All.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {colleges.map((c) => {
                  const best = bestByInst.get(c.id);
                  return (
                    <li key={c.id} className="grid gap-2 px-4 py-3 md:grid-cols-[1fr_auto] md:items-center">
                      <div className="min-w-0">
                        <Link href={`/colleges/${c.slug}`} className="font-medium hover:underline">{titleCase(c.name)}</Link>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                          <span>{[c.city ? titleCase(c.city) : c.district, c.state].filter(Boolean).join(", ")}</span>
                          <OwnershipTag o={c.ownership} />
                          {c.nirfRank ? <Tag tone="accent">NIRF {c.nirfYear} #{c.nirfRank}</Tag> : null}
                          {c.josaaType ? <Tag>{c.josaaType}</Tag> : null}
                          {c.onSeatwise ? <Tag tone="safe">On Seatwise</Tag> : null}
                        </div>
                      </div>
                      {best?.band ? <div className="text-right text-xs"><span className="num text-sm font-semibold">{Math.round(best.chance * 100)}%</span> <span className="text-muted">for {best.branch.split("(")[0]!.trim().slice(0, 32)}</span></div> : null}
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="border-t border-rule px-4 py-2.5 text-xs text-muted">
              {search ? "Searching all 70,000 institutions in the AISHE directory." : `${tabCourse ? tabCourse.name : courseNames.join(", ") || "Your courses"} in ${sp.states.length ? sp.states.join(", ") : (sp.homeState ?? "all states")}, best NIRF rank first. Outside JoSAA, AISHE lists colleges but not their courses, so we match course words in the college's name.`}{" "}
              <Link href={`/colleges${sp.homeState ? `?state=${encodeURIComponent(sp.homeState)}` : ""}`} className="link">Browse everything</Link>
            </div>
          </section>

          <Panel title="Your exams" action={<Link href="/me/profile#exams" className="text-xs text-muted hover:text-ink">Edit</Link>} pad={false}>
            {sp.exams.length === 0 ? (
              <p className="px-4 py-5 text-sm text-muted">No exams added. <Link href="/exams" className="link">See every exam</Link> and add the ones you are writing.</p>
            ) : (
              <ul className="divide-y divide-rule">
                {sp.exams.map((x) => {
                  const e = byId.get(x.examId);
                  if (!e) return null;
                  const evs = eventsFor(e.events, sp.stream);
                  const st = statusLine(evs);
                  const el = eligibility(e, sp);
                  const nxt = timeline(evs).next;
                  return (
                    <li key={x.examId} className="grid gap-2 px-4 py-3 md:grid-cols-[1fr_auto] md:items-center">
                      <div>
                        <div className="flex items-center gap-2"><Link href={`/exams#${e.id}`} className="font-medium hover:underline">{e.name}</Link><span className="text-xs text-muted">{x.status === "result" ? `Result: ${x.score}` : x.status === "appeared" ? "Written" : "Will write"}</span></div>
                        <div className={cn("text-xs", el.state === "below" ? "text-danger" : el.state === "ok" ? "text-safe" : "text-muted")}>{el.text}</div>
                      </div>
                      <div className="text-right text-xs">
                        <div className={cn(st.tone === "safe" ? "text-safe" : st.tone === "accent" ? "text-accent-ink" : "text-muted")}>{st.text}</div>
                        {nxt && !nxt.approx ? <div className="text-subtle">{fmtWindow(nxt)}</div> : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="Seatwise Score" action={<Link href="/me/profile" className="text-xs text-muted hover:text-ink">Improve</Link>}>
            <div className="flex justify-center py-1"><ScoreRing value={sp.score} /></div>
            {score ? (
              <dl className="mt-4 space-y-2 text-sm">
                {([["Class 12 marks", score.class12, score.class12Max ?? 25], [score.examUsed ? `Exam (${score.examUsed})` : "Exam result", score.standing, score.standingMax ?? 60], ["Documents", score.evidence, 10], ["Profile", score.completeness, 5]] as const)
                  .filter(([, , max]) => max > 0)
                  .map(([k, v, max]) => (
                    <div key={k}>
                      <div className="flex justify-between"><dt className="text-muted">{k}</dt><dd className="num">{v} / {max}</dd></div>
                      <div className="mt-1 h-1 rounded-full bg-wash-2"><div className="h-1 rounded-full bg-teal" style={{ width: `${(v / max) * 100}%` }} /></div>
                    </div>
                  ))}
              </dl>
            ) : null}
            {score?.notes.length ? <p className="mt-3 text-xs text-muted">{score.notes[0]}.</p> : null}
            <p className="mt-3 border-t border-rule pt-3 text-xs text-muted">Colleges see your score band to find you. It never changes which colleges we show you.</p>
          </Panel>

          <Panel title="Who can see you" action={<Link href="/me/privacy" className="text-xs text-muted hover:text-ink">Change</Link>}>
            <div className="text-sm">
              {g.visible ? <><Tag tone="safe">Visible</Tag> <span className="ml-1 text-muted">anonymously</span></> : <Tag>Hidden</Tag>}
              <p className="mt-2 text-muted">{g.visible ? "Colleges see your marks band, exams and courses. Your details open only when you accept an offer." : "Colleges cannot find you or send offers."}</p>
            </div>
          </Panel>

          <Panel title="Saved colleges" pad={false}>
            {saved.length ? (
              <ul className="divide-y divide-rule text-sm">
                {saved.map((s) => (
                  <li key={s.institutionId} className="px-4 py-2.5">
                    <Link href={`/colleges/${s.institution.slug}`} className="hover:underline">{titleCase(s.institution.name)}</Link>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">{s.institution.state} <OwnershipTag o={s.institution.ownership} /></div>
                  </li>
                ))}
              </ul>
            ) : <p className="px-4 py-4 text-sm text-muted">Tap “Save” on any college page to keep it here.</p>}
          </Panel>
        </aside>
      </div>
    </div>
  );
}
