/**
 * The student's home page answers three questions: where am I, what should I do next, and what if it does not work out.
 * Pure: the page gathers the data, this decides what to say.
 */
import { eligibility, examsYouCanStillTake, fmtWindow, timeline, type ExamLite } from "./exams";
import { maskEmail } from "./privacy";

export type GuideInput = {
  isMinor: boolean;
  guardianApproved: boolean;
  guardianEmail: string | null;
  /** When the approval email last went out (null: not sent yet), and whether this server can send email at all. */
  guardianSentAt?: Date | null;
  emailReady?: boolean;
  discoverable: boolean;
  visibleSince: Date | null;
  class12Percent: number | null;
  stream: string | null;
  category: string;
  homeState: string | null;
  courses: string[];
  chosen: { examId: string; status: string; score: number | null }[];
  catalog: ExamLite[];
  openOffers: number;
  offersEver: number;
  now?: number;
};

export type Step = { label: string; state: "done" | "now" | "todo"; hint: string };
export type Action = { title: string; body: string; cta?: { label: string; href: string; external?: boolean }; tone: "brand" | "accent" | "safe" | "calm" };

const QUIET_DAYS = 21;
const LOW_MARKS = 60;

export function guide(g: GuideInput) {
  const now = g.now ?? Date.now();
  const visible = g.discoverable && (!g.isMinor || g.guardianApproved);
  const byId = new Map(g.catalog.map((e) => [e.id, e]));
  const mine = g.chosen.map((c) => ({ ...c, exam: byId.get(c.examId) })).filter((c): c is typeof c & { exam: ExamLite } => !!c.exam);

  const steps: Step[] = [
    { label: "Your details", state: "done", hint: "Marks, stream and courses" },
    { label: "Colleges can see you", state: visible ? "done" : "now", hint: visible ? "Anonymously: no name or number" : g.isMinor && !g.guardianApproved ? "Waiting for your parent" : "Turned off" },
    { label: "Colleges shortlist you", state: g.offersEver > 0 ? "done" : visible ? "now" : "todo", hint: g.offersEver > 0 ? `${g.offersEver} so far` : "Shortlists and offers land here" },
    { label: "You decide", state: g.openOffers > 0 ? "now" : "todo", hint: "Share details only if you say yes" },
  ];

  // ── The single next action
  let next: Action;
  const closing = mine
    .filter((m) => m.status === "planning")
    .map((m) => ({ m, t: timeline(m.exam.events, now) }))
    .filter((x) => x.t.applyOpen && x.t.applyOpen.closesInDays <= 21)
    .sort((a, b) => a.t.applyOpen!.closesInDays - b.t.applyOpen!.closesInDays)[0];
  const awaitingResult = mine.find((m) => m.score == null && m.exam.scoreKind && hasHeldExam(m.exam, now));

  if (g.isMinor && !g.guardianApproved)
    next = {
      tone: "accent",
      title: "Waiting for your parent or guardian",
      body: !g.guardianEmail
        ? "Add a parent's email in Privacy so they can approve. Until then colleges cannot see you."
        : g.guardianSentAt
          ? `We emailed an approval link to ${maskEmail(g.guardianEmail)}. Only they can approve; colleges can see you once they do. You can still explore and check exams.`
          : g.emailReady === false
            ? "We could not email your parent yet because email is not set up on this site. Seatwise support will contact them; meanwhile you can explore and check exams."
            : `The approval email to ${maskEmail(g.guardianEmail)} has not gone out yet. Send it again, or check the address in Privacy.`,
      cta: { label: g.guardianEmail ? "Send the link again" : "Add their email", href: g.guardianEmail ? "#guardian" : "/me/privacy" },
    };
  else if (!g.discoverable)
    next = { tone: "brand", title: "Let colleges find you", body: "Your profile is hidden, so colleges cannot send you offers. Turning it on shows them your marks band and courses, never your name or number.", cta: { label: "Turn on", href: "/me/privacy" } };
  else if (g.openOffers > 0)
    next = { tone: "brand", title: g.openOffers === 1 ? "A college would like to hear from you" : `${g.openOffers} colleges would like to hear from you`, body: "Read their shortlist note or offer. Nothing is shared unless you say yes, and you choose exactly what to share.", cta: { label: "See them", href: "#offers" } };
  else if (closing)
    next = { tone: "accent", title: `Apply for ${closing.m.exam.name}: closes in ${closing.t.applyOpen!.closesInDays} days`, body: `Applications are on the official site. Mark it as applied here once you are done.`, cta: { label: "Official site", href: closing.m.exam.website, external: true } };
  else if (g.class12Percent == null)
    next = { tone: "brand", title: "Add your Class 12 marks", body: "Marks are what every college looks at first. If your boards are not out yet, enter what you expect and update it later.", cta: { label: "Add marks", href: "/me/profile" } };
  else if (!mine.length)
    next = { tone: "brand", title: "Pick the exams you are taking", body: "We will track their dates for you and check that your marks meet each exam's rule.", cta: { label: "Choose exams", href: "/me/profile#exams" } };
  else if (awaitingResult)
    next = { tone: "brand", title: `Add your ${awaitingResult.exam.name} result`, body: "Colleges look for students with results. It also lifts your score.", cta: { label: "Add result", href: "/me/profile#exams" } };
  else
    next = { tone: "calm", title: "You are all set. Colleges can find you.", body: "Nothing to do right now. Most offers come after exam results, so it is normal to wait. We will email you when a college writes." };

  // ── Marks warnings
  const below = mine.map((m) => ({ m, el: eligibility(m.exam, g) })).filter((x) => x.el.state === "below");
  const lowMarks = g.class12Percent != null && (g.class12Percent < LOW_MARKS || below.length > 0);

  // ── Plan B: low marks, or colleges have been quiet for three weeks
  const quiet = visible && g.offersEver === 0 && !!g.visibleSince && now - g.visibleSince.getTime() > QUIET_DAYS * 86_400_000;
  const chosenIds = g.chosen.map((c) => c.examId);
  // First, exams for the student's own courses; if none are left, widen to anything open to their stream and marks.
  const forCourses = examsYouCanStillTake(g.catalog, g, chosenIds, now);
  const widened = forCourses.length === 0;
  const alternatives = (widened ? examsYouCanStillTake(g.catalog, { ...g, courses: [] }, chosenIds, now) : forCourses).slice(0, 5);
  const planB =
    lowMarks || quiet
      ? {
          reason: lowMarks ? ("marks" as const) : ("quiet" as const),
          title: lowMarks ? "Your marks still open plenty of doors" : "No college has written yet. Here is what you can do meanwhile",
          points: [
            ...below.map((b) => `${b.m.exam.name}: ${b.el.text}.${b.m.exam.id === "jee-main" || b.m.exam.id === "jee-advanced" ? " Being in your board's top 20 percentile also counts, and you can still write the exam." : ""}`),
            ...(lowMarks ? ["Many private universities and state colleges admit with 45–50% and run their own tests. The exams below accept your marks."] : []),
            ...(quiet ? ["That is common before results. Colleges search most after exam results are out.", "Add more courses or states in your profile: you will match more searches.", "Upload your marksheet. Colleges see a ‘checked’ label next to verified marks."] : []),
            widened && alternatives.length ? "Nothing else is left for the courses you picked, but these exams lead to related courses you can take:" : "You never have to wait for an offer. Apply to these exams directly:",
          ],
          exams: alternatives.map((a) => ({ id: a.exam.id, name: a.exam.name, scope: a.exam.scope, why: a.el.text, when: a.t.applyOpen ? `Applications close in ${a.t.applyOpen.closesInDays} days` : a.t.next ? (a.t.next.approx ? `${a.t.next.label}: ${fmtWindow(a.t.next)}` : `${a.t.next.label} in ${a.t.next.inDays} days`) : "", website: a.exam.website })),
        }
      : null;

  return { steps, next, planB, visible };
}

function hasHeldExam(e: ExamLite, now: number) {
  return e.events.some((ev) => ev.kind === "exam" && !ev.approx && new Date(ev.end ?? ev.start).getTime() < now);
}
