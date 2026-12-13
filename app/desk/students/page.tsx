import { createHash } from "node:crypto";

import { MatchesTable, type MatchRow } from "@/components/desk/matches-table";
import { Notice, PageHeader } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { requireInstitution } from "@/lib/auth/guards";
import { creditBalance } from "@/lib/credits";
import { db } from "@/lib/db";
import { daysAgo, nowMs } from "@/lib/utils";
import type { Prisma } from "@/lib/generated/prisma/client";
import { decay, interestBand } from "@/lib/intent/engine";
import { STATES } from "@/lib/recommend/branches";
import { COURSES, courseBySlug } from "@/lib/courses";
import { examCatalog } from "@/lib/exams-server";
import { bestAt } from "@/lib/recommend/fit";
import { marksBand, rankBand } from "@/lib/score";
import { utility } from "@/lib/yield";
import { acceptanceModel, MIN_OFFERS } from "@/lib/yield-model";

type SP = Record<string, string | undefined>;
const code = (id: string) => "SW-" + createHash("sha256").update(id).digest("hex").slice(0, 6).toUpperCase();
const budgetBand = (b: number | null) => (b == null ? "Not given" : b >= 2_000_000 ? "₹8 L+" : `Up to ₹${(b / 1e5).toFixed(1).replace(".0", "")} L`);

export default async function FindStudents({ searchParams }: { searchParams: Promise<SP> }) {
  const { institution, approved } = await requireInstitution("/desk/students");
  const sp = await searchParams;
  const where: Prisma.StudentProfileWhereInput = {
    discoverable: true,
    onboardedAt: { not: null },
    // Demo colleges see only demo students (and a real account the presenter attached); real colleges never see demo students.
    user: institution.isDemo ? { OR: [{ isDemo: true }, { demoGuest: true }] } : { isDemo: false },
    OR: [{ isMinor: false }, { guardianApprovedAt: { not: null } }],
    ...(sp.course ? { courses: { has: sp.course } } : {}),
    ...(sp.exam ? { exams: { some: { examId: sp.exam } } } : {}),
    ...(sp.minMarks ? { class12Percent: { gte: Number(sp.minMarks) } } : {}),
    ...(sp.state ? { homeState: sp.state } : {}),
    ...(sp.scholarship ? { wantsScholarship: true } : {}),
    ...(sp.open ? { autoShare: true } : {}),
    ...(sp.minScore ? { score: { gte: Number(sp.minScore) } } : {}),
    ...(sp.maxRank ? { jeeMainRank: { lte: Number(sp.maxRank) } } : {}),
  };
  const savedBy = new Set((await db.savedCollege.findMany({ where: { institutionId: institution.id }, select: { userId: true } })).map((x) => x.userId));
  const [students, forecasts, programmes, balance, myOffers, myConsents, interest, { model, answered }] = await Promise.all([
    db.studentProfile.findMany({
      where, orderBy: { score: { sort: "desc", nulls: "last" } }, take: 600,
      include: {
        records: { select: { status: true } },
        exams: { select: { examId: true, status: true } },
        offers: { where: { status: { in: ["SENT", "SEEN"] }, expiresAt: { gt: new Date() } }, select: { scholarshipInr: true, netFeeInr: true, institution: { select: { josaaType: true, state: true } } } },
      },
    }),
    db.forecast.findMany({ where: { programme: { institutionId: institution.id } }, select: { programmeId: true, quota: true, seatType: true, gender: true, lastClosing: true, sigma: true, programme: { select: { branch: true } } } }),
    db.programme.findMany({ where: { institutionId: institution.id }, select: { id: true, branch: true, annualFeeInr: true, forecasts: { where: { seatType: "OPEN", gender: "Neutral" }, select: { lastClosing: true }, take: 1 } }, orderBy: { branch: "asc" } }),
    creditBalance(institution.id),
    db.offer.findMany({ where: { institutionId: institution.id }, select: { studentId: true, status: true }, orderBy: { createdAt: "desc" } }),
    db.consent.findMany({ where: { institutionId: institution.id, withdrawnAt: null }, select: { studentId: true, unlock: { select: { id: true } } } }),
    db.intentEvent.findMany({ where: { institutionId: institution.id, userId: { not: null }, createdAt: { gte: daysAgo(60) } }, select: { userId: true, weight: true, createdAt: true } }),
    acceptanceModel(institution.isDemo),
  ]);
  const examName = new Map((await examCatalog()).map((e) => [e.id, e.name]));
  const fRows = forecasts.map((f) => ({ ...f, branch: f.programme.branch }));
  const interestBy = new Map<string, number>();
  const now = nowMs();
  for (const e of interest) interestBy.set(e.userId!, (interestBy.get(e.userId!) ?? 0) + e.weight * decay((now - e.createdAt.getTime()) / 86_400_000));
  const statusBy = new Map<string, string>();
  for (const o of myOffers) if (!statusBy.has(o.studentId)) statusBy.set(o.studentId, `offer ${o.status.toLowerCase()}`);
  for (const c of myConsents) statusBy.set(c.studentId, c.unlock ? "unlocked" : "accepted");

  let rows: MatchRow[] = students.map((s) => {
    const best = fRows.length ? bestAt(s, fRows, institution) : null;
    const pressure = model ? s.offers.reduce((a, o) => a + Math.exp(Math.min(30, utility(model, { institutionType: o.institution.josaaType, branchMatch: false, homeState: o.institution.state === s.homeState, scholarshipInr: o.scholarshipInr, netFeeInr: o.netFeeInr, budgetInr: s.budgetInr, rank: s.jeeMainRank, closingRank: null }))), 0) : 0;
    return {
      id: s.userId, code: code(s.userId), rankBand: rankBand(s.jeeMainRank), marksBand: marksBand(s.class12Percent), homeState: s.homeState,
      courses: s.branches, budget: budgetBand(s.budgetInr), budgetInr: s.budgetInr, scholarship: s.wantsScholarship, score: s.score,
      evidence: s.records.some((r) => r.status === "CHECKED") ? "checked" : s.records.some((r) => r.status === "UPLOADED") ? "uploaded" : s.rankIsPredicted ? "predicted" : "self-reported",
      interest: interestBand(interestBy.get(s.userId)), best: best && best.chance >= 0.05 ? best : null, openProfile: s.autoShare, status: statusBy.get(s.userId) ?? null,
      walletPressure: pressure, rank: s.jeeMainRank,
      exams: s.exams.map((e) => examName.get(e.examId) ?? e.examId), wants: s.courses.map((c) => courseBySlug(c)?.short ?? c), stream: s.stream, marksExpected: s.class12Status === "appearing",
      aboutMe: s.aboutMe, savedUs: savedBy.has(s.userId),
    };
  });
  if (sp.fit && fRows.length) rows = rows.filter((r) => r.best && r.best.chance >= 0.4);
  if (sp.interested) rows = rows.filter((r) => r.interest);
  if (sp.saved) rows = rows.filter((r) => r.savedUs);
  if (sp.about) rows = rows.filter((r) => r.aboutMe);
  rows.sort((a, b) => (b.best?.chance ?? 0) - (a.best?.chance ?? 0) || (b.score ?? 0) - (a.score ?? 0));
  rows = rows.slice(0, 200);

  return (
    <div>
      <PageHeader
        eyebrow="Find students"
        title="Students who fit your seats"
        description="Anonymous profiles of students who chose to be discoverable. You see bands, not exact numbers. Names and contact details open only after a student agrees and you spend a credit."
      />
      {institution.isDemo ? <Notice tone="accent" title="Demo college">You are seeing sample students created for demonstrations. Real colleges never see them, and they disappear with npm run demo:off.</Notice> : null}
      <form className="mb-4 grid gap-2 rounded-lg border border-rule bg-paper p-3 md:grid-cols-[1fr_1fr_1fr_110px_110px_130px_auto]">
        <Select name="course" defaultValue={sp.course ?? ""}><option value="">Any course</option>{COURSES.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Select>
        <Select name="exam" defaultValue={sp.exam ?? ""}><option value="">Any exam</option>{[...examName].map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
        <Select name="state" defaultValue={sp.state ?? ""}><option value="">Any home state</option>{STATES.map((s) => <option key={s}>{s}</option>)}</Select>
        <Input name="minMarks" type="number" placeholder="Min 12th %" defaultValue={sp.minMarks} />
        <Input name="minScore" type="number" placeholder="Min score" defaultValue={sp.minScore} />
        <Input name="maxRank" type="number" placeholder="JEE rank up to" defaultValue={sp.maxRank} />
        <Button type="submit">Filter</Button>
        <div className="flex flex-wrap gap-4 text-sm md:col-span-7">
          {([["fit", "Likely to get a seat with you (40%+)"], ["scholarship", "Needs a scholarship"], ["open", "Open profile only"], ["interested", "Has viewed your page"], ["saved", "Saved your college"], ["about", "Wrote an About me"]] as const).map(([k, l]) => (
            <label key={k} className="flex items-center gap-1.5"><input type="checkbox" name={k} value="1" defaultChecked={!!sp[k]} className="accent-[var(--brand)]" /> {l}</label>
          ))}
        </div>
      </form>
      <MatchesTable
        rows={rows}
        programmes={programmes.map((p) => ({ id: p.id, branch: p.branch, fee: p.annualFeeInr, closing: p.forecasts[0]?.lastClosing ?? null }))}
        balance={balance}
        institutionType={institution.josaaType}
        institutionState={institution.state}
        approved={approved}
        model={model}
        answered={answered}
        minOffers={MIN_OFFERS}
      />
      <p className="mt-3 text-xs text-muted">Showing up to 200, ordered by fit with your programmes, then Seatwise Score. Fit uses your JoSAA closing ranks; it is the student&apos;s admission chance, not a judgement of the student.</p>
    </div>
  );
}
