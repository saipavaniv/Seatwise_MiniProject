/**
 * Exam timelines and eligibility. Pure functions, shared by server pages and client components.
 * Dates come as "YYYY-MM-DD" (announced) or "YYYY-MM" (the body's usual month, flagged approx).
 */
export type ExamEvent = { label: string; kind: "apply" | "exam"; start: string; end?: string; approx?: boolean };

export type ExamLite = {
  id: string;
  name: string;
  full?: string;
  scope: string;
  homeState: string | null;
  website: string;
  streams: string[];
  courses: string[];
  summary?: string;
  minGeneral: number | null;
  minReserved: number | null;
  reservedFor: string[];
  marksBasis: string | null;
  marksNote: string | null;
  scoreKind: string | null;
  scoreLabel: string | null;
  scoreMax: number | null;
  predicts: boolean;
  events: ExamEvent[];
  verifiedAt?: Date | string;
};

const DAY = 86_400_000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Start or end of a date string. A month-only date covers the whole month. */
export function dayOf(s: string, edge: "start" | "end" = "start"): Date {
  const [y, m, d] = s.split("-").map(Number) as [number, number, number?];
  if (d) return new Date(Date.UTC(y, m - 1, d, edge === "end" ? 23 : 0, edge === "end" ? 59 : 0));
  return edge === "start" ? new Date(Date.UTC(y, m - 1, 1)) : new Date(Date.UTC(y, m, 0, 23, 59));
}

export function windowOf(e: ExamEvent) {
  return { from: dayOf(e.start), to: dayOf(e.end ?? e.start, "end") };
}

/** "20–28 Jan 2027", "17 Apr 2027", "Apr 2027 (expected)". */
export function fmtWindow(e: ExamEvent) {
  const one = (s: string) => {
    const [y, m, d] = s.split("-").map(Number) as [number, number, number?];
    return { y, m, d };
  };
  const a = one(e.start);
  const b = e.end ? one(e.end) : null;
  let text: string;
  if (!a.d) text = b && (b.m !== a.m || b.y !== a.y) ? `${MONTHS[a.m - 1]}${b.y !== a.y ? ` ${a.y}` : ""}–${MONTHS[b.m - 1]} ${b.y}` : `${MONTHS[a.m - 1]} ${a.y}`;
  else if (!b || !b.d) text = `${a.d} ${MONTHS[a.m - 1]} ${a.y}`;
  else if (a.m === b.m && a.y === b.y) text = a.d === b.d ? `${a.d} ${MONTHS[a.m - 1]} ${a.y}` : `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
  else text = `${a.d} ${MONTHS[a.m - 1]}${a.y !== b.y ? ` ${a.y}` : ""} – ${b.d} ${MONTHS[b.m - 1]} ${b.y}`;
  return e.approx ? `${text} (expected)` : text;
}

export type Timeline = {
  /** An application window open today. */
  applyOpen: (ExamEvent & { closesInDays: number }) | null;
  /** The next event that has not ended yet. */
  next: (ExamEvent & { inDays: number; ongoing: boolean }) | null;
  /** Everything in this cycle is over. */
  over: boolean;
};

export function timeline(events: ExamEvent[], now = Date.now()): Timeline {
  const sorted = [...events].sort((a, b) => windowOf(a).from.getTime() - windowOf(b).from.getTime());
  let applyOpen: Timeline["applyOpen"] = null;
  let next: Timeline["next"] = null;
  for (const e of sorted) {
    const w = windowOf(e);
    if (w.to.getTime() < now) continue;
    const ongoing = w.from.getTime() <= now;
    if (e.kind === "apply" && ongoing && !e.approx && !applyOpen) applyOpen = { ...e, closesInDays: Math.max(0, Math.ceil((w.to.getTime() - now) / DAY)) };
    if (!next) next = { ...e, inDays: Math.max(0, Math.ceil((w.from.getTime() - now) / DAY)), ongoing };
  }
  return { applyOpen, next, over: !next };
}

/** One short line for a chip: what is happening and when. */
export function statusLine(events: ExamEvent[], now = Date.now()) {
  const t = timeline(events, now);
  if (t.applyOpen) return { tone: "safe" as const, text: t.applyOpen.closesInDays <= 1 ? "Applications close today" : `Applications open · close in ${t.applyOpen.closesInDays} days` };
  if (!t.next) return { tone: "muted" as const, text: "This year's cycle is over" };
  if (t.next.ongoing) return { tone: "accent" as const, text: t.next.approx ? `${t.next.label}: usually open now, check the official site` : `${t.next.label} on now` };
  if (t.next.approx) return { tone: "muted" as const, text: `${t.next.label}: ${fmtWindow(t.next)}` };
  return { tone: t.next.inDays <= 30 ? ("accent" as const) : ("muted" as const), text: `${t.next.label} in ${t.next.inDays} days` };
}

/** Drop the other stream's sittings (MHT CET runs separate PCM and PCB attempts). */
export function eventsFor(events: ExamEvent[], stream?: string | null) {
  if (stream === "PCM") return events.filter((e) => !/\bPCB\b/.test(e.label));
  if (stream === "PCB") return events.filter((e) => !/\bPCM\b/.test(e.label));
  return events;
}

// ───────────── Eligibility

export type Eligibility =
  | { state: "ok"; need: number | null; text: string }
  | { state: "below"; need: number; text: string }
  | { state: "no-min"; need: null; text: string }
  | { state: "unknown"; need: number | null; text: string }
  | { state: "stream"; need: null; text: string };

/**
 * Does this student meet the exam's Class 12 rule? Uses the overall percentage the student gave us, which is a
 * reasonable stand-in for the subject aggregate most exams use. The page always says which aggregate counts.
 */
export function eligibility(exam: Pick<ExamLite, "minGeneral" | "minReserved" | "reservedFor" | "marksBasis" | "marksNote" | "streams" | "name">, s: { class12Percent?: number | null; category?: string | null; stream?: string | null }): Eligibility {
  if (s.stream && !exam.streams.includes(s.stream)) return { state: "stream", need: null, text: `Not open to your stream (${exam.streams.join(", ")})` };
  const reserved = !!s.category && exam.reservedFor.includes(s.category);
  const need = reserved ? (exam.minReserved ?? exam.minGeneral) : exam.minGeneral;
  if (need == null) return { state: "no-min", need: null, text: exam.marksNote ?? "No minimum percentage" };
  if (s.class12Percent == null) return { state: "unknown", need, text: `Needs ${need}% in ${exam.marksBasis ?? "Class 12"}` };
  if (s.class12Percent >= need) return { state: "ok", need, text: `You meet the ${need}% rule` };
  return { state: "below", need, text: `Needs ${need}% in ${exam.marksBasis ?? "Class 12"}; you have ${s.class12Percent}%` };
}

/** Exams worth suggesting to a student: right stream, marks rule met (or none), not already chosen, not over. */
export function examsYouCanStillTake<T extends ExamLite>(all: T[], s: { class12Percent?: number | null; category?: string | null; stream?: string | null; homeState?: string | null; courses?: string[] }, chosen: string[], now = Date.now()) {
  return all
    .filter((e) => !chosen.includes(e.id))
    .map((e) => ({ exam: e, el: eligibility(e, s), t: timeline(e.events, now) }))
    .filter((x) => x.el.state !== "stream" && x.el.state !== "below" && !x.t.over)
    .filter((x) => !s.courses?.length || x.exam.courses.some((c) => s.courses!.includes(c)))
    .sort((a, b) => {
      // Home-state exams first, then open applications, then soonest.
      const home = (x: typeof a) => (x.exam.homeState && x.exam.homeState === s.homeState ? 0 : 1);
      const open = (x: typeof a) => (x.t.applyOpen ? 0 : 1);
      const soon = (x: typeof a) => x.t.next?.inDays ?? 9999;
      return home(a) - home(b) || open(a) - open(b) || soon(a) - soon(b);
    });
}
