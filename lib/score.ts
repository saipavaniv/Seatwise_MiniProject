/**
 * Seatwise Score (0–100): a plain summary of academic standing that colleges filter on.
 * It is shown to the student with its parts, and never used to rank colleges for the student.
 * Marks come first, because every college in India looks at Class 12 marks, whatever exam it uses.
 *
 *   55% Class 12 percentage
 *   30% best comparable exam result, when there is one:
 *         JEE Main   100 · e^(−CRL / 1.5 lakh)  (10,000 ≈ 94 · 50,000 ≈ 72 · 1 lakh ≈ 51)
 *                    a percentile is first turned into an approximate CRL (12 lakh candidates)
 *         NEET UG    score / 720
 *         percentile exams (CUET, MHT CET)  percentile / 100
 *       With no comparable exam result, Class 12 carries 85% instead, so a student who has not
 *       written an exam yet is not pushed to the bottom.
 *   10% evidence: uploaded or checked scorecards
 *    5% profile completeness
 */
export const JEE_MAIN_CANDIDATES = 1_200_000;

export type ExamScore = { examId: string; name: string; scoreKind: string | null; score: number | null; scoreMax?: number | null };

export type ScoreInput = {
  jeeMainRank?: number | null;
  jeeMainPercentile?: number | null;
  class12Percent?: number | null;
  rankIsPredicted?: boolean;
  exams?: ExamScore[];
  records: { status: string }[];
  complete: { phone: boolean; prefs: boolean; budget: boolean; city: boolean };
};

export type ScoreBreakdown = {
  standing: number; class12: number; evidence: number; completeness: number; total: number; notes: string[];
  class12Max: number; standingMax: number; examUsed: string | null;
};

/** 0–1 standing from one exam result, or null when the result cannot be compared fairly. */
export function examStanding(e: ExamScore): number | null {
  if (e.score == null) return null;
  if (e.examId === "jee-main" && e.scoreKind === "rank") return Math.exp(-e.score / 150_000);
  if (e.scoreKind === "percentile") return Math.min(1, Math.max(0, e.score / 100));
  if (e.scoreKind === "marks" && e.scoreMax) return Math.min(1, Math.max(0, e.score / e.scoreMax));
  return null;
}

export function seatwiseScore(s: ScoreInput): ScoreBreakdown {
  const notes: string[] = [];
  const candidates: { name: string; v: number }[] = [];
  let rank = s.jeeMainRank ?? null;
  if (rank == null && s.jeeMainPercentile != null) rank = Math.max(1, Math.round(((100 - s.jeeMainPercentile) / 100) * JEE_MAIN_CANDIDATES));
  if (rank != null && !s.rankIsPredicted) candidates.push({ name: "JEE Main", v: Math.exp(-rank / 150_000) });
  if (s.rankIsPredicted) notes.push("Your JEE rank is an estimate; it counts once you add the official one");
  for (const e of s.exams ?? []) {
    if (e.examId === "jee-main") continue;
    const v = examStanding(e);
    if (v != null) candidates.push({ name: e.name, v });
  }
  const best = candidates.sort((a, b) => b.v - a.v)[0] ?? null;
  const class12Max = best ? 55 : 85;
  const standingMax = best ? 30 : 0;
  const standing = best ? best.v * standingMax : 0;
  const class12 = ((s.class12Percent ?? 0) / 100) * class12Max;
  if (!s.class12Percent) notes.push("Add your Class 12 percentage (or your expected marks)");
  const ev = s.records.some((r) => r.status === "CHECKED") ? 10 : s.records.some((r) => r.status === "UPLOADED") ? 6 : 0;
  if (ev < 10) notes.push(ev ? "A checked marksheet adds 4 more points" : "Upload your marksheet to add up to 10 points");
  const c = s.complete;
  const completeness = ((+c.phone + +c.prefs + +c.budget + +c.city) / 4) * 5;
  const total = Math.round(standing + class12 + ev + completeness);
  return { standing: round1(standing), class12: round1(class12), evidence: ev, completeness: round1(completeness), total: Math.min(100, total), notes, class12Max, standingMax, examUsed: best?.name ?? null };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

export function scoreBand(score: number | null | undefined) {
  if (score == null) return "Unscored";
  if (score >= 85) return "85–100";
  if (score >= 70) return "70–84";
  if (score >= 55) return "55–69";
  return "Below 55";
}

/** Coarse bands colleges see before a student shares anything. */
export function rankBand(rank: number | null | undefined) {
  if (!rank) return "—";
  const edges = [1000, 5000, 10000, 25000, 50000, 100000, 200000, 400000];
  let lo = 1;
  for (const e of edges) {
    if (rank <= e) return `${fmtK(lo)}–${fmtK(e)}`;
    lo = e + 1;
  }
  return "400K+";
}
export function marksBand(p: number | null | undefined) {
  if (p == null) return "—";
  if (p >= 95) return "95%+";
  const lo = Math.floor(p / 5) * 5;
  return `${lo}–${lo + 5}%`;
}
const fmtK = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}K` : String(n));
