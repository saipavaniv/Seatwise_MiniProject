import Link from "next/link";
import { unstable_cache } from "next/cache";

import { Marquee } from "@/components/motion/marquee";
import { CountUp, Reveal } from "@/components/motion/reveal";
import { PathCard, type PathScenario } from "@/components/motion/path-card";
import { StateMap } from "@/components/public/state-map";
import { Prov } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { CREDIT_BACK_HOURS, PACKS } from "@/lib/credits";
import cutoffModel from "@/lib/data/cutoff_model.json";
import { COURSES, courseBySlug } from "@/lib/courses";
import { db } from "@/lib/db";
import { examsYouCanStillTake, fmtWindow, statusLine, timeline } from "@/lib/exams";
import { examCatalog } from "@/lib/exams-server";
import { exploreWhere } from "@/lib/recommend/explore";
import { fmtInt, titleCase } from "@/lib/utils";

/** Real numbers for the hero card: three example students from different streams. */
const scenarios = unstable_cache(
  async (): Promise<PathScenario[]> => {
    const catalog = await examCatalog();
    const people = [
      { who: "Science with Maths, wants Computer Science", stream: "PCM", marks: 86, state: "Telangana", course: "btech-cse", category: "OPEN" },
      { who: "Science with Biology, wants Pharmacy", stream: "PCB", marks: 62, state: "Kerala", course: "bpharm", category: "OBC-NCL" },
      { who: "Commerce, wants Business Administration", stream: "Commerce", marks: 54, state: "Maharashtra", course: "bba", category: "OPEN" },
    ];
    const out: PathScenario[] = [];
    for (const p of people) {
      const ok = examsYouCanStillTake(catalog, { class12Percent: p.marks, stream: p.stream, category: p.category, homeState: p.state }, []);
      const where = exploreWhere({ courses: [p.course], states: [p.state] });
      const [colleges, government] = await Promise.all([
        db.institution.count({ where }),
        db.institution.count({ where: { AND: [where, { ownership: { in: ["government", "aided"] } }] } }),
      ]);
      const first = ok.find((x) => x.t.applyOpen) ?? ok[0];
      out.push({
        who: p.who, marks: p.marks, stream: p.stream === "PCM" ? "Maths" : p.stream === "PCB" ? "Biology" : p.stream, state: p.state,
        course: courseBySlug(p.course)?.short ?? p.course,
        exams: ok.slice(0, 4).map((x) => ({ name: x.exam.name, note: x.exam.minGeneral == null ? "no minimum marks" : `needs ${x.el.need ?? x.exam.minGeneral}%` })),
        examsTotal: ok.length, colleges, government,
        next: first ? `${first.exam.name}: ${first.t.applyOpen ? `applications close in ${first.t.applyOpen.closesInDays} days` : `${first.t.next!.label.toLowerCase()} ${first.t.next!.approx ? fmtWindow(first.t.next!) : `in ${first.t.next!.inDays} days`}`}` : null,
      });
    }
    return out;
  },
  ["home-paths-v1"],
  { revalidate: 3600 },
);

const short = (n: string) =>
  titleCase(n)
    .replace("Indian Institute of Technology", "IIT")
    .replace("National Institute of Technology", "NIT")
    .replace("Indian Institute of Information Technology", "IIIT")
    .replace(/^IIT \((?:BHU|ISM)\) /, "IIT ");

export default async function Home() {
  const [institutions, cutoffs, forecasts, nirfRows, top, sc, catalog, byState] = await Promise.all([
    db.institution.count({ where: { isDemo: false } }),
    db.cutoff.count(),
    db.forecast.count(),
    db.nirfRank.count(),
    db.nirfRank.findMany({ where: { year: 2025 }, orderBy: { rank: "asc" }, take: 10, include: { institution: { select: { slug: true } } } }),
    scenarios(),
    examCatalog(),
    db.institution.groupBy({ by: ["state"], where: { isDemo: false }, _count: { _all: true } }),
  ]);
  const stateCounts = Object.fromEntries(byState.map((r) => [r.state, r._count._all]));
  const upcoming = catalog
    .map((e) => ({ e, t: timeline(e.events), st: statusLine(e.events) }))
    .filter((x) => x.t.next)
    .sort((a, b) => (a.t.applyOpen ? 0 : 1) - (b.t.applyOpen ? 0 : 1) || (a.t.applyOpen?.closesInDays ?? a.t.next!.inDays) - (b.t.applyOpen?.closesInDays ?? b.t.next!.inDays))
    .slice(0, 7)
    .map((x) => ({ id: x.e.id, name: x.e.name, scope: x.e.scope, ...x.st }));
  const prev = new Map(
    (await db.nirfRank.findMany({ where: { year: 2024, aisheCode: { in: top.map((t) => t.aisheCode).filter(Boolean) as string[] } }, select: { aisheCode: true, rank: true } })).map((r) => [r.aisheCode, r.rank]),
  );
  const last = cutoffModel.backtests.at(-1)!;
  const ticker = [
    ...upcoming.map((u) => (
      <span key={u.id} className="text-sm text-cream/80">
        {u.name} <span className="text-cream/45">·</span> <span className="font-semibold text-accent">{u.text.toLowerCase()}</span>
      </span>
    )),
    ...top.slice(0, 8).map((t) => (
      <span key={t.id} className="text-sm text-cream/80">
        <span className="text-cream/45">NIRF 2025</span> <span className="num font-semibold text-accent">#{t.rank}</span> {short(t.name)}
      </span>
    )),
  ];

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-rule">
        <div className="pointer-events-none absolute -right-40 -top-40 size-[520px] rounded-full bg-accent/15 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-48 -left-32 size-[460px] rounded-full bg-brand/10 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-6 py-16 md:grid-cols-[1.15fr_1fr] md:py-20">
          <div className="flex flex-col justify-center">
            <div className="rise font-mono text-[11px] uppercase tracking-[0.12em] text-brand">AISHE · NIRF · JoSAA · {catalog.length} entrance exams</div>
            <h1 className="display rise mt-5 text-[46px] font-medium leading-[1.02] md:text-[64px]" style={{ animationDelay: "80ms" }}>
              Find the college
              <br />
              that <em>fits</em> <span className="ink-underline">your marks.</span>
            </h1>
            <p className="rise mt-6 max-w-lg text-[16.5px] leading-relaxed text-ink-2" style={{ animationDelay: "160ms" }}>
              Every college in India&apos;s official directory, every major entrance exam with its dates and marks rule, and real JoSAA chances. When you are ready,
              verified colleges can make you an offer, and nobody sees your details unless you say yes.
            </p>
            <div className="rise mt-8 flex flex-wrap gap-3" style={{ animationDelay: "240ms" }}>
              <ButtonLink href="/signin?intent=student" size="lg">Create my profile</ButtonLink>
              <ButtonLink href="/colleges" size="lg" variant="secondary">Explore colleges</ButtonLink>
            </div>
            <div className="rise mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted" style={{ animationDelay: "320ms" }}>
              <span>Free for students. Two minutes.</span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/30 bg-teal-wash px-2.5 py-1 font-medium text-ink-2">
                <svg viewBox="0 0 16 16" className="size-3.5" aria-hidden><path d="M4 7V5a4 4 0 1 1 8 0v2h.5A1.5 1.5 0 0 1 14 8.5v5A1.5 1.5 0 0 1 12.5 15h-9A1.5 1.5 0 0 1 2 13.5v-5A1.5 1.5 0 0 1 3.5 7H4Zm2 0h4V5a2 2 0 1 0-4 0v2Z" fill="currentColor" /></svg>
                Your phone number is encrypted. Not even our team can see it.
              </span>
            </div>
          </div>
          <div className="rise rounded-xl border border-rule bg-paper p-5 shadow-[0_24px_60px_-28px_rgba(92,20,33,0.35)]" style={{ animationDelay: "200ms" }}>
            <PathCard scenarios={sc} />
          </div>
        </div>
      </section>

      {/* Ticker of real numbers */}
      <section className="border-b border-brand-ink bg-brand py-3.5">
        <Marquee items={ticker} />
      </section>

      {/* Facts */}
      <section className="border-b border-rule bg-paper">
        <div className="mx-auto grid max-w-6xl grid-cols-2 px-6 md:grid-cols-4 md:divide-x md:divide-rule">
          {([
            [institutions, "institutions", "AISHE directory"],
            [cutoffs, "closing ranks", "JoSAA final rounds, 2016–2024"],
            [forecasts, "2025 rank bands", "Seatwise forecast"],
            [nirfRows, "NIRF entries", "Overall, 2017–2025"],
          ] as const).map(([n, l, s], k) => (
            <Reveal key={l} delay={k * 90} className="py-8 md:px-6 first:md:pl-0">
              <div className="display text-[40px] font-medium leading-none text-brand"><CountUp value={n} /></div>
              <div className="mt-2 text-sm font-medium">{l}</div>
              <div className="mt-0.5 font-mono text-[11px] text-subtle">{s}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Three doors */}
      <section className="mx-auto max-w-6xl px-6 pt-20">
        <Reveal>
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-brand">Start anywhere</div>
          <h2 className="display mt-3 text-[34px] font-medium leading-tight">Three things you can do here.</h2>
        </Reveal>
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          {([
            ["01", "Explore colleges", `${fmtInt(institutions)} institutions. Government or private, any state, any course, with NIRF ranks where they exist.`, "/colleges", "Explore"],
            ["02", "Check exams and courses", `${catalog.length} entrance exams with this year’s dates and the Class 12 marks each one needs, plus plain guides to ${COURSES.length} courses.`, "/exams", "See exams"],
            ["03", "Let colleges find you", "Make a profile in two minutes. Colleges that fit can send you an offer. You decide who gets your details.", "/signin?intent=student", "Create profile"],
          ] as const).map(([n, t, b, href, cta], k) => (
            <Reveal key={n} delay={k * 90}>
              <Link href={href} className={`group flex h-full flex-col rounded-xl border p-6 transition-colors ${k === 2 ? "border-brand bg-brand text-white hover:bg-brand-ink" : "border-rule bg-paper hover:border-ink"}`}>
                <span className={`font-mono text-xs ${k === 2 ? "text-accent" : "text-brand"}`}>{n}</span>
                <span className="display mt-3 text-[23px] font-medium leading-snug">{t}</span>
                <span className={`mt-2 flex-1 text-sm leading-relaxed ${k === 2 ? "text-white/80" : "text-muted"}`}>{b}</span>
                <span className="mt-5 text-sm font-medium">{cta} <span className="inline-block transition-transform group-hover:translate-x-1">→</span></span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Map + live exam dates */}
      <section className="mx-auto max-w-6xl px-6 pt-20">
        <div className="grid gap-8 rounded-xl border border-rule bg-paper p-6 md:grid-cols-[1.1fr_1fr] md:p-8">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-brand">Explore by state</div>
            <h2 className="display mt-2 text-[26px] font-medium">Where the colleges are</h2>
            <p className="mt-1 mb-5 text-sm text-muted">Tap a state to see its colleges. Switch between government and private on the next page.</p>
            <StateMap counts={stateCounts} href={(st) => (st ? `/colleges?state=${encodeURIComponent(st)}` : "/colleges")} />
          </div>
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-brand">Coming up</div>
            <h2 className="display mt-2 text-[26px] font-medium">Exam dates to watch</h2>
            <ul className="mt-4 divide-y divide-rule border-y border-rule">
              {upcoming.map((u) => (
                <li key={u.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div>
                    <Link href={`/exams#${u.id}`} className="text-sm font-medium hover:underline">{u.name}</Link>
                    <div className="text-xs text-muted">{u.scope}</div>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${u.tone === "safe" ? "bg-safe-wash text-safe" : u.tone === "accent" ? "bg-accent-wash text-accent-ink" : "bg-wash text-muted"}`}>{u.text}</span>
                </li>
              ))}
            </ul>
            <Link href="/exams" className="link mt-3 inline-block text-sm">All exams, eligibility and dates</Link>
          </div>
        </div>
      </section>

      {/* How it works: three lanes */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <Reveal>
          <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-brand">How it works</div>
          <h2 className="display mt-3 max-w-3xl text-[38px] font-medium leading-[1.1]">
            Students decide who reaches them. Colleges pay only for students who <em>said yes.</em>
          </h2>
        </Reveal>
        <Lanes />
      </section>

      {/* What colleges see */}
      <section className="border-y border-rule bg-paper">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-[1fr_1.3fr]">
          <Reveal>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-teal">Privacy by design</div>
            <h2 className="display mt-3 text-[34px] font-medium leading-tight">What a college sees, step by step</h2>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-2">
              Colleges search anonymous profiles. Your name and number stay hidden until you accept an offer and pick exactly which details to share, and for
              how long. Every time a college opens your details, you are told who, when and why.
            </p>
            <Link href="/privacy" className="link mt-5 inline-block text-sm">Read the privacy notice</Link>
          </Reveal>
          <Reveal delay={120} className="overflow-hidden rounded-lg border border-rule bg-cream/40 text-sm">
            <div className="grid grid-cols-[1.2fr_1fr_1fr_1fr] bg-teal font-mono text-[10.5px] uppercase tracking-wider text-cream/85">
              <div className="px-3 py-2.5">Field</div>
              <div className="px-3 py-2.5">Searching</div>
              <div className="px-3 py-2.5">You accepted</div>
              <div className="px-3 py-2.5">College paid</div>
            </div>
            {[
              ["Rank band, marks band", 1, 1, 1],
              ["Preferred course, home state", 1, 1, 1],
              ["Seatwise Score", 1, 1, 1],
              ["Name", 0, 0, 2],
              ["Phone, email", 0, 0, 2],
              ["Exact rank, marks, category", 0, 0, 2],
            ].map(([f, a, b, c]) => (
              <div key={f as string} className="grid grid-cols-[1.2fr_1fr_1fr_1fr] border-t border-rule bg-paper">
                <div className="px-3 py-3">{f}</div>
                {[a, b, c].map((v, i) => (
                  <div key={i} className="px-3 py-3">
                    {v === 1 ? (
                      <span className="inline-flex items-center gap-1.5 text-ink"><span className="size-1.5 rounded-full bg-teal" />Visible</span>
                    ) : v === 2 ? (
                      <span className="inline-flex items-center gap-1.5 font-medium text-brand"><span className="size-1.5 rounded-full bg-accent" />If you chose it</span>
                    ) : (
                      <span className="text-subtle">Hidden</span>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </Reveal>
        </div>
      </section>

      {/* NIRF */}
      <section className="mx-auto max-w-6xl px-6 py-20">
        <Reveal className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-brand">NIRF 2025 · Overall</div>
            <h2 className="display mt-3 text-[34px] font-medium">The top ten, with last year beside it</h2>
          </div>
          <Link href="/rankings" className="link text-sm">All years and parameters</Link>
        </Reveal>
        <Reveal delay={100} className="mt-8 overflow-hidden rounded-lg border border-rule bg-paper">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-rule text-left text-xs text-muted">
                <th className="w-20 px-5 py-3 font-medium">Rank</th>
                <th className="px-4 py-3 font-medium">Institution</th>
                <th className="hidden px-4 py-3 font-medium md:table-cell">City</th>
                <th className="px-4 py-3 text-right font-medium">Score</th>
                <th className="px-5 py-3 text-right font-medium">2024</th>
              </tr>
            </thead>
            <tbody>
              {top.map((r) => {
                const p = r.aisheCode ? prev.get(r.aisheCode) : undefined;
                const move = p ? p - r.rank : 0;
                return (
                  <tr key={r.id} className="group border-t border-rule transition-colors hover:bg-cream/70">
                    <td className="px-5 py-3"><span className="display text-[22px] font-medium text-brand">{r.rank}</span></td>
                    <td className="px-4 py-3">
                      {r.institution ? <Link href={`/colleges/${r.institution.slug}`} className="font-medium group-hover:underline">{titleCase(r.name)}</Link> : titleCase(r.name)}
                    </td>
                    <td className="hidden px-4 py-3 text-muted md:table-cell">{r.city}</td>
                    <td className="num px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="hidden h-1.5 w-20 overflow-hidden rounded-full bg-wash-2 sm:block"><span className="block h-full rounded-full bg-teal" style={{ width: `${r.score}%` }} /></span>
                        {r.score.toFixed(2)}
                      </div>
                    </td>
                    <td className="num px-5 py-3 text-right">
                      {p ?? "—"}
                      {move ? <span className={`ml-1.5 text-[11px] ${move > 0 ? "text-safe" : "text-danger"}`}>{move > 0 ? "▲" : "▼"}{Math.abs(move)}</span> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Reveal>
        <p className="mt-3 font-mono text-[11px] text-subtle">Source: National Institutional Ranking Framework, Ministry of Education (nirfindia.org). <Prov kind="official" className="ml-1" /></p>
      </section>

      {/* Methods */}
      <section className="border-t border-rule bg-paper">
        <div className="mx-auto grid max-w-6xl md:grid-cols-3">
          {([
            [`${(cutoffModel.admit_ece_2024 * 100).toFixed(1)}%`, "calibration error", `Back-tested on the ${last.year} counselling: when we said 70%, about 70% got in.`, "border-t-teal"],
            [`${Math.round((1 - last.logloss_learned_spread / last.logloss_constant_spread) * 100)}%`, "better than a fixed margin", "LightGBM learns how much each programme's cut-off moves from year to year.", "border-t-accent"],
            ["0", "paid placements", "Suggestions come from cut-offs and your preferences only. No college can pay to rank higher.", "border-t-brand"],
          ] as const).map(([n, l, d, border], k) => (
            <Reveal key={l} delay={k * 100} className={`border-t-4 ${border} px-6 py-10 md:border-r md:border-r-rule last:md:border-r-0`}>
              <div className="display text-[48px] font-medium leading-none">{n}</div>
              <div className="mt-2 text-sm font-semibold">{l}</div>
              <p className="mt-2 text-sm leading-relaxed text-muted">{d}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Colleges */}
      <section className="relative -mb-16 overflow-hidden bg-brand text-white">
        <div className="pointer-events-none absolute -right-24 top-10 size-[380px] rounded-full bg-accent/25 blur-3xl" aria-hidden />
        <div className="relative mx-auto grid max-w-6xl gap-12 px-6 py-20 md:grid-cols-[1.2fr_1fr]">
          <Reveal>
            <div className="font-mono text-[11px] uppercase tracking-[0.12em] text-accent">For admission teams</div>
            <h2 className="display mt-3 text-[38px] font-medium leading-[1.1]">Reach students who fit your courses. Pay per <em className="!text-accent">conversation</em>, not per lead list.</h2>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-white/75">
              Filter anonymous profiles by rank band, marks, course and scholarship need. Send an offer. When a student accepts, one Connect Credit opens their
              details and a chat. If they withdraw within {CREDIT_BACK_HOURS} hours, the credit comes back.
            </p>
            <ButtonLink href="/for-colleges" variant="accent" size="lg" className="mt-8">See how it works</ButtonLink>
          </Reveal>
          <Reveal delay={120} className="grid content-center gap-3">
            {Object.values(PACKS).map((p, k) => (
              <div key={p.id} className={`flex items-center justify-between rounded-lg border px-5 py-4 backdrop-blur ${k === 1 ? "border-accent bg-white/12" : "border-white/15 bg-white/5"}`}>
                <div>
                  <div className="font-medium">{p.name} {k === 1 ? <span className="ml-2 rounded-sm bg-accent px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-ink">Popular</span> : null}</div>
                  <div className="text-xs text-white/60">{p.credits} Connect Credits · ₹{fmtInt(p.pricePaise / 100 / p.credits)} each</div>
                </div>
                <div className="display text-[26px] font-medium">₹{fmtInt(p.pricePaise / 100)}</div>
              </div>
            ))}
          </Reveal>
        </div>
      </section>
    </>
  );
}

const STEPS: { lane: 0 | 1 | 2; title: string; body: string }[] = [
  { lane: 0, title: "Build a profile", body: "Class 12 marks, stream, exams, the courses you like and a short note about yourself." },
  { lane: 1, title: "Match and guide", body: "Exams your marks qualify for, colleges for each course, dates to watch, and a Plan B if marks are low." },
  { lane: 2, title: "Find and shortlist", body: "Anonymous list: marks band, exams, courses, state, about-me note. No names, no numbers." },
  { lane: 2, title: "Shortlist or offer", body: "‘We would like to know more’, or a seat with fee and scholarship. Free to send, capped per week." },
  { lane: 0, title: "Accept and choose what to share", body: "Pick the fields and how long the college may use them. A consent receipt is issued." },
  { lane: 1, title: "Unlock for one credit", body: "Only now is your phone decrypted, for that one college. Not even Seatwise admins can see it. You are told who opened it and when." },
  { lane: 0, title: "Report if anything feels wrong", body: "One tap reports a pushy college. Seatwise warns it anonymously; repeated reports pause its offers." },
];
const LANE = [
  { name: "Student", head: "text-teal", box: "border-teal/30 bg-teal-wash", dot: "bg-teal" },
  { name: "Seatwise", head: "text-brand", box: "border-brand bg-brand text-white", dot: "bg-brand" },
  { name: "College", head: "text-accent-ink", box: "border-accent/50 bg-accent-wash", dot: "bg-accent" },
];

function Lanes() {
  return (
    <div className="mt-12 overflow-x-auto">
      <div className="relative min-w-[720px]">
        <div className="grid grid-cols-[56px_1fr_1fr_1fr] gap-x-4 pb-3">
          <div />
          {LANE.map((l) => (
            <div key={l.name} className={`flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] ${l.head}`}><span className={`size-2 rounded-full ${l.dot}`} />{l.name}</div>
          ))}
        </div>
        {/* vertical lane guides */}
        <div className="pointer-events-none absolute inset-y-8 left-[56px] right-0 grid grid-cols-3 gap-x-4" aria-hidden>
          {[0, 1, 2].map((k) => <div key={k} className="mx-auto w-px border-l border-dashed border-rule-strong" />)}
        </div>
        {STEPS.map((s, i) => (
          <Reveal key={s.title} delay={i * 70} className="relative grid grid-cols-[56px_1fr_1fr_1fr] gap-x-4 py-2">
            <div className="display flex items-center text-[22px] font-medium text-subtle">{String(i + 1).padStart(2, "0")}</div>
            {[0, 1, 2].map((lane) =>
              lane === s.lane ? (
                <div key={lane} className={`relative rounded-lg border px-4 py-3 shadow-[0_8px_24px_-16px_rgba(60,40,20,0.35)] ${LANE[lane]!.box}`}>
                  <div className="text-sm font-semibold">{s.title}</div>
                  <div className={`mt-1 text-xs leading-relaxed ${lane === 1 ? "text-white/75" : "text-ink-2"}`}>{s.body}</div>
                </div>
              ) : (
                <div key={lane} />
              ),
            )}
          </Reveal>
        ))}
      </div>
    </div>
  );
}
