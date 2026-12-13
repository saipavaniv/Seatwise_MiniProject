import type { Metadata } from "next";
import Link from "next/link";

import { optionalUser } from "@/lib/auth/guards";
import { courseBySlug, STREAMS } from "@/lib/courses";
import { db } from "@/lib/db";
import { eligibility, fmtWindow, statusLine, timeline, windowOf, type ExamLite } from "@/lib/exams";
import { examCatalog } from "@/lib/exams-server";
import { cn, fmtDate, nowMs } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Entrance exams after Class 12: dates and eligibility",
  description: "JEE, NEET, CUET, state CETs, BITSAT, VITEEE, CLAT and more: who can take each exam, the Class 12 marks needed, and the 2027 dates.",
};

export default async function Exams({ searchParams }: { searchParams: Promise<{ stream?: string }> }) {
  const sp = await searchParams;
  const [catalog, user] = await Promise.all([examCatalog(), optionalUser()]);
  const me = user?.role === "student" ? await db.studentProfile.findUnique({ where: { userId: user.id }, select: { class12Percent: true, category: true, stream: true, homeState: true, exams: { select: { examId: true } } } }) : null;
  const stream = sp.stream ?? me?.stream ?? null;
  const list = catalog.filter((e) => !stream || e.streams.includes(stream));
  const national = list.filter((e) => !e.homeState);
  const states = list.filter((e) => e.homeState).sort((a, b) => (a.homeState === me?.homeState ? -1 : b.homeState === me?.homeState ? 1 : a.name.localeCompare(b.name)));
  const mine = new Set(me?.exams.map((e) => e.examId));
  const checked = catalog.reduce((d, e) => (e.verifiedAt && new Date(e.verifiedAt) > d ? new Date(e.verifiedAt) : d), new Date(0));

  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="eyebrow">Exams</div>
      <h1 className="mt-2 display text-[30px] font-medium">Entrance exams after Class 12</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Who can take each exam, the Class 12 marks it needs, and this year&apos;s dates. Each exam links to its official site. {me ? "Ticks and warnings use the marks in your profile." : "Sign in to see which ones your marks qualify for."}</p>

      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/exams" className={cn("rounded-md border px-3 py-1.5", !sp.stream && !me?.stream ? "border-ink bg-ink text-white" : "border-rule-strong hover:border-ink")}>All streams</Link>
        {STREAMS.map((s) => (
          <Link key={s.key} href={`/exams?stream=${s.key}`} className={cn("rounded-md border px-3 py-1.5", stream === s.key ? "border-ink bg-ink text-white" : "border-rule-strong hover:border-ink")}>{s.label}</Link>
        ))}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">National</h2>
      <div className="grid gap-4 md:grid-cols-2">{national.map((e) => <ExamCard key={e.id} e={e} me={me} mine={mine.has(e.id)} />)}</div>
      {states.length ? (
        <>
          <h2 className="mt-10 mb-3 text-lg font-semibold">State exams</h2>
          <div className="grid gap-4 md:grid-cols-2">{states.map((e) => <ExamCard key={e.id} e={e} me={me} mine={mine.has(e.id)} />)}</div>
        </>
      ) : null}

      <div className="mt-10 rounded-lg border border-rule bg-wash p-4 text-sm text-ink-2">
        <strong>Looking for UPSC, CAT or GATE?</strong> Those come after a degree. UPSC Civil Services needs a bachelor&apos;s degree in any subject, so a BA, B.Sc, B.Com or B.Tech all keep that door open.
      </div>
      <p className="mt-6 font-mono text-[11px] text-subtle">Compiled from the conducting bodies&apos; notices; last checked {fmtDate(checked)}. Dates marked “expected” are the body&apos;s usual month and are not yet announced. Always confirm on the official site before you pay any fee.</p>
    </div>
  );
}

function ExamCard({ e, me, mine }: { e: ExamLite; me: { class12Percent: number | null; category: string; stream: string | null } | null; mine: boolean }) {
  const st = statusLine(e.events);
  const el = me ? eligibility(e, me) : null;
  const now = nowMs();
  const t = timeline(e.events, now);
  return (
    <article id={e.id} className="scroll-mt-20 rounded-lg border border-rule bg-paper">
      <header className="flex items-start justify-between gap-3 border-b border-rule px-4 py-3">
        <div>
          <h3 className="font-semibold">{e.name} {mine ? <span className="ml-1 rounded bg-teal-wash px-1.5 py-0.5 text-[11px] font-medium text-teal">In your plan</span> : null}</h3>
          <div className="text-xs text-muted">{e.full} · {e.scope}</div>
        </div>
        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium", st.tone === "safe" ? "bg-safe-wash text-safe" : st.tone === "accent" ? "bg-accent-wash text-accent-ink" : "bg-wash text-muted")}>{st.text}</span>
      </header>
      <div className="space-y-3 px-4 py-3 text-sm">
        <p className="text-ink-2">{e.summary}</p>
        <div>
          <div className="text-xs font-medium text-subtle">Class 12 marks needed</div>
          <div>{e.minGeneral != null ? <>{e.minGeneral}%{e.minReserved != null && e.minReserved !== e.minGeneral ? ` (${e.minReserved}% for ${e.reservedFor.join(", ")})` : ""} in {e.marksBasis}</> : "No minimum percentage"}</div>
          {e.marksNote ? <div className="text-xs text-muted">{e.marksNote}</div> : null}
          {el ? <div className={cn("mt-1 text-xs font-medium", el.state === "ok" ? "text-safe" : el.state === "below" || el.state === "stream" ? "text-danger" : "text-muted")}>{el.state === "ok" ? "✓ " : el.state === "below" ? "! " : ""}{el.text}</div> : null}
        </div>
        <div>
          <div className="text-xs font-medium text-subtle">Dates</div>
          <ul className="mt-1 space-y-0.5">
            {e.events.map((ev) => {
              const past = windowOf(ev).to.getTime() < now;
              const isNext = t.next && t.next.label === ev.label && t.next.start === ev.start;
              return (
                <li key={ev.label + ev.start} className={cn("flex justify-between gap-3", past ? "text-subtle line-through decoration-rule-strong" : isNext ? "font-medium" : "")}>
                  <span>{ev.label}</span><span className="num text-right">{fmtWindow(ev)}</span>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="flex flex-wrap gap-1.5">{e.courses.map((c) => courseBySlug(c)).filter(Boolean).slice(0, 6).map((c) => <Link key={c!.slug} href={`/courses/${c!.slug}`} className="rounded bg-wash px-1.5 py-0.5 text-[11px] text-ink-2 hover:bg-wash-2">{c!.short}</Link>)}</div>
      </div>
      <footer className="flex items-center justify-between border-t border-rule px-4 py-2.5 text-xs">
        <span className="flex gap-4">
          <a href={e.website} target="_blank" rel="noreferrer" className="link">Official site ↗</a>
          {e.predicts ? <Link href="/rank-check" className="link">Check JoSAA chances</Link> : null}
        </span>
        {me && !mine ? <Link href="/me/profile#exams" className="text-muted hover:text-ink">Add to my exams</Link> : null}
      </footer>
    </article>
  );
}
