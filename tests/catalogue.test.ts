/**
 * Data-integrity and product-rule tests: the exam and course catalogue must stay consistent, every stream must
 * have somewhere to go, and the anonymous "About me" must never leak contact details.
 */
import fs from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { ABOUT_MAX, checkAboutMe } from "../lib/about";
import { COURSES, STREAMS, courseBySlug, coursesFor, familiesFor } from "../lib/courses";
import { eventsFor, examsYouCanStillTake, type ExamLite } from "../lib/exams";
import { guide } from "../lib/guide";

const raw = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, "../data/exams.json"), "utf8")) as { verifiedAt: string; exams: (ExamLite & { sources?: string[]; homeState?: string | null })[] };
// Same defaults the seed applies when a field is left out of data/exams.json.
const EXAMS: ExamLite[] = raw.exams.map((e) => ({ ...e, homeState: e.homeState ?? null, scoreMax: e.scoreMax ?? null, reservedFor: e.reservedFor ?? [], minReserved: e.minReserved ?? null, minGeneral: e.minGeneral ?? null, marksBasis: e.marksBasis ?? null, marksNote: e.marksNote ?? null, scoreKind: e.scoreKind ?? null, scoreLabel: e.scoreLabel ?? null, predicts: e.predicts ?? false }));
const NOW = Date.UTC(2026, 11, 13);

describe("About me stays anonymous", () => {
  it("accepts ordinary notes, including course names and year ranges", () => {
    for (const ok of [
      "I want to do B.Com and then CA. I help in my family shop.",
      "I took a drop year 2023-2024 to prepare for NEET.",
      "Scored 92% in maths. Interested in B.Tech CSE or B.Sc Data Science.",
      "",
    ])
      expect(checkAboutMe(ok).ok, ok).toBe(true);
  });
  it("rejects emails, phone numbers, links, domains and social handles", () => {
    for (const bad of [
      "mail me at riya.k@example.org",
      "call 98765 43210",
      "+91-98765-43210",
      "see https://my-portfolio.dev",
      "portfolio at riyadesigns.in",
      "find me @riya_codes",
      "ping me on WhatsApp",
      "my insta is open",
    ])
      expect(checkAboutMe(bad).ok, bad).toBe(false);
  });
  it(`limits the note to ${ABOUT_MAX} characters and tidies whitespace`, () => {
    expect(checkAboutMe("a".repeat(ABOUT_MAX + 1)).ok).toBe(false);
    expect(checkAboutMe("  hello \n  world  ")).toEqual({ ok: true, text: "hello world" });
    expect(checkAboutMe("   ")).toEqual({ ok: true, text: null });
  });
});

describe("course and exam catalogue", () => {
  it("has unique course slugs and every course is open to at least one stream", () => {
    const slugs = COURSES.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const c of COURSES) expect(c.streams.length, c.slug).toBeGreaterThan(0);
    expect(COURSES.length).toBeGreaterThanOrEqual(30);
  });
  it("links every exam only to courses and streams that exist", () => {
    const streams = new Set(STREAMS.map((s) => s.key));
    expect(EXAMS).toHaveLength(20);
    for (const e of EXAMS) {
      for (const c of e.courses) expect(courseBySlug(c), `${e.id} → ${c}`).toBeDefined();
      for (const s of e.streams) expect(streams.has(s as never), `${e.id} → ${s}`).toBe(true);
      expect(e.events.length, e.id).toBeGreaterThan(0);
      for (const ev of e.events) expect(ev.start, e.id).toMatch(/^\d{4}-\d{2}(-\d{2})?$/);
      expect(e.website, e.id).toMatch(/^https:\/\//);
    }
  });
  it("gives every stream, including Vocational, at least five courses", () => {
    for (const s of STREAMS) expect(coursesFor(s.key).length, s.key).toBeGreaterThanOrEqual(5);
  });
  it("keeps mixed course picks as separate families (e.g. CSE with Economics)", () => {
    const fams = familiesFor(["btech-cse", "btech-ece", "ba"]);
    expect(fams).toContain("Computer Science");
    expect(fams).toContain("Electronics");
  });
  it("shows each student only the exam sittings for their stream", () => {
    const ev = [
      { label: "Exam (PCM)", kind: "exam" as const, start: "2027-05" },
      { label: "Exam (PCB)", kind: "exam" as const, start: "2027-05" },
    ];
    expect(eventsFor(ev, "PCM").map((e) => e.label)).toEqual(["Exam (PCM)"]);
    expect(eventsFor(ev, "PCB").map((e) => e.label)).toEqual(["Exam (PCB)"]);
    expect(eventsFor(ev, "PCMB")).toHaveLength(2);
  });
});

describe("Seatwise works for every student, not only JEE", () => {
  it("finds an exam still open for a 55% student in every stream", () => {
    for (const s of STREAMS) {
      const open = examsYouCanStillTake(EXAMS, { class12Percent: 55, category: "OPEN", stream: s.key }, [], NOW);
      expect(open.length, s.key).toBeGreaterThan(0);
      expect(open.every((x) => x.exam.streams.includes(s.key)), s.key).toBe(true);
    }
  });
  it("never suggests JEE Main to a Commerce or Arts student", () => {
    for (const stream of ["Commerce", "Arts", "Vocational"]) {
      const ids = examsYouCanStillTake(EXAMS, { class12Percent: 90, stream }, [], NOW).map((x) => x.exam.id);
      expect(ids).not.toContain("jee-main");
      expect(ids).toContain("cuet-ug");
    }
  });
});

describe("Home page guidance", () => {
  const base = {
    isMinor: false, guardianApproved: false, guardianEmail: null, discoverable: true, visibleSince: new Date(NOW - 5 * 86_400_000),
    class12Percent: 82, stream: "Commerce", category: "OPEN", homeState: "Maharashtra", courses: ["bcom"],
    chosen: [{ examId: "cuet-ug", status: "planning", score: null }], catalog: EXAMS, openOffers: 0, offersEver: 0, now: NOW,
  };
  it("says colleges shortlist the student, and the student decides", () => {
    const g = guide(base);
    expect(g.steps.map((s) => s.label)).toEqual(["Your details", "Colleges can see you", "Colleges shortlist you", "You decide"]);
    expect(guide({ ...base, openOffers: 2, offersEver: 2 }).next.title).toBe("2 colleges would like to hear from you");
  });
  it("offers a Plan B when marks are low", () => {
    const g = guide({ ...base, class12Percent: 48 });
    expect(g.planB?.reason).toBe("marks");
    expect(g.planB?.exams.length).toBeGreaterThan(0);
  });
  it("offers a Plan B when no college has written for three weeks", () => {
    const g = guide({ ...base, visibleSince: new Date(NOW - 30 * 86_400_000) });
    expect(g.planB?.reason).toBe("quiet");
  });
  it("asks a parent to approve before an under-18 student is visible", () => {
    const g = guide({ ...base, isMinor: true, guardianEmail: "parent@example.org" });
    expect(g.visible).toBe(false);
    expect(g.next.title).toMatch(/parent or guardian/);
  });
});
