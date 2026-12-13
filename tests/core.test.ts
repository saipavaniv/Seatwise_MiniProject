import { createHmac } from "node:crypto";

import { describe, expect, it } from "vitest";

import { decay, scoreIntent } from "../lib/intent/engine";
import { admitChance, bandOf, rankForChance } from "../lib/recommend/chance";
import { bestAt } from "../lib/recommend/fit";
import { marksBand, rankBand, seatwiseScore } from "../lib/score";


describe("admission chance", () => {
  it("is 50% at the centre and falls as rank worsens", () => {
    expect(admitChance(1000, 1000, 0.2)).toBeCloseTo(0.5, 3);
    expect(admitChance(800, 1000, 0.2)).toBeGreaterThan(0.8);
    expect(admitChance(1400, 1000, 0.2)).toBeLessThan(0.1);
  });
  it("labels bands", () => {
    expect(bandOf(0.85)).toBe("safe");
    expect(bandOf(0.5)).toBe("target");
    expect(bandOf(0.2)).toBe("reach");
    expect(bandOf(0.05)).toBeNull();
  });
  it("inverts to the rank needed for a chance", () => {
    const r = rankForChance(0.8, 5000, 0.15);
    expect(admitChance(r, 5000, 0.15)).toBeCloseTo(0.8, 2);
  });
});

describe("intent engine", () => {
  it("halves a score every half-life", () => {
    expect(decay(14)).toBeCloseTo(0.5, 5);
    expect(decay(0)).toBe(1);
  });
  it("ranks the course with the strongest recent signal first", () => {
    const now = new Date("2026-06-01T00:00:00Z");
    const ago = (d: number) => new Date(now.getTime() - d * 86_400_000);
    const p = scoreIntent(
      [
        { type: "view_programme", weight: 1, branch: "Civil", state: null, institutionId: null, createdAt: ago(60) },
        { type: "view_programme", weight: 1, branch: "Civil", state: null, institutionId: null, createdAt: ago(60) },
        { type: "save", weight: 5, branch: "Computer Science", state: null, institutionId: "i1", createdAt: ago(1) },
      ],
      now,
    );
    expect(p.branches[0]!.key).toBe("Computer Science");
    expect(p.institutions[0]!.key).toBe("i1");
  });
});

describe("Seatwise Score", () => {
  const full = { phone: true, prefs: true, budget: true, city: true };
  it("puts Class 12 marks first and adds the best exam result", () => {
    const b = seatwiseScore({ jeeMainRank: 10000, class12Percent: 90, records: [{ status: "CHECKED" }], complete: full });
    expect(b.class12).toBeCloseTo(49.5, 1);
    expect(b.standing).toBeCloseTo(30 * Math.exp(-10000 / 150000), 1);
    expect(b.examUsed).toBe("JEE Main");
    expect(b.total).toBe(Math.round(b.standing + b.class12 + 10 + 5));
  });
  it("lets marks carry 85% when there is no comparable exam yet", () => {
    const b = seatwiseScore({ class12Percent: 80, records: [], complete: full });
    expect(b.class12Max).toBe(85);
    expect(b.class12).toBeCloseTo(68, 1);
    expect(b.standing).toBe(0);
  });
  it("compares NEET by marks out of 720 and picks the best exam", () => {
    const b = seatwiseScore({ class12Percent: 70, exams: [{ examId: "neet-ug", name: "NEET UG", scoreKind: "marks", score: 540, scoreMax: 720 }, { examId: "cuet-ug", name: "CUET UG", scoreKind: "percentile", score: 60 }], records: [], complete: full });
    expect(b.examUsed).toBe("NEET UG");
    expect(b.standing).toBeCloseTo(22.5, 1);
  });
  it("does not count a predicted rank", () => {
    expect(seatwiseScore({ jeeMainRank: 1000, rankIsPredicted: true, records: [], complete: { phone: false, prefs: false, budget: false, city: false } }).standing).toBe(0);
  });
  it("shows colleges bands, not exact values", () => {
    expect(rankBand(7200)).toBe("5K–10K");
    expect(marksBand(91.4)).toBe("90–95%");
  });
});

describe("exams", async () => {
  const { eligibility, timeline, fmtWindow, examsYouCanStillTake } = await import("../lib/exams");
  const jee = { name: "JEE Main", minGeneral: 75, minReserved: 65, reservedFor: ["SC", "ST"], marksBasis: "Class 12 aggregate", marksNote: null, streams: ["PCM", "PCMB"] };
  it("applies the reserved-category rule only to the categories it names", () => {
    expect(eligibility(jee, { class12Percent: 70, category: "SC", stream: "PCM" }).state).toBe("ok");
    expect(eligibility(jee, { class12Percent: 70, category: "OBC-NCL", stream: "PCM" }).state).toBe("below");
    expect(eligibility(jee, { class12Percent: 90, stream: "PCB" }).state).toBe("stream");
  });
  it("finds the open window and the next event", () => {
    const now = Date.UTC(2026, 11, 11);
    const t = timeline([{ label: "Apply", kind: "apply", start: "2026-12-01", end: "2026-12-20" }, { label: "Exam", kind: "exam", start: "2027-04", approx: true }], now);
    expect(t.applyOpen?.closesInDays).toBe(10);
    expect(t.next?.label).toBe("Apply");
    expect(timeline([{ label: "Exam", kind: "exam", start: "2026-12-06" }], now).over).toBe(true);
    expect(fmtWindow({ label: "x", kind: "exam", start: "2027-01-20", end: "2027-01-28" })).toBe("20–28 Jan 2027");
    expect(fmtWindow({ label: "x", kind: "exam", start: "2027-04", approx: true })).toBe("Apr 2027 (expected)");
  });
  it("suggests only exams the student can still take", () => {
    const now = Date.UTC(2026, 11, 11);
    const base = { scope: "National", homeState: null, website: "", courses: ["btech-cse"], marksBasis: null, marksNote: null, scoreKind: null, scoreLabel: null, scoreMax: null, predicts: false, reservedFor: [], minReserved: null };
    const list = [
      { ...base, id: "a", name: "A", streams: ["PCM"], minGeneral: 75, events: [{ label: "Exam", kind: "exam" as const, start: "2027-05" }] },
      { ...base, id: "b", name: "B", streams: ["PCM"], minGeneral: 45, events: [{ label: "Exam", kind: "exam" as const, start: "2027-05" }] },
      { ...base, id: "c", name: "C", streams: ["PCM"], minGeneral: null, events: [{ label: "Exam", kind: "exam" as const, start: "2026-11-01" }] },
    ];
    expect(examsYouCanStillTake(list, { class12Percent: 60, stream: "PCM" }, [], now).map((x) => x.exam.id)).toEqual(["b"]);
  });
});

describe("fit at an institution", () => {
  const rows = [
    { programmeId: "cse", branch: "Computer Science and Engineering", quota: "OS", seatType: "OPEN", gender: "Neutral", lastClosing: 3000, sigma: 0.15 },
    { programmeId: "civ", branch: "Civil Engineering", quota: "OS", seatType: "OPEN", gender: "Neutral", lastClosing: 20000, sigma: 0.15 },
    { programmeId: "civ", branch: "Civil Engineering", quota: "HS", seatType: "OPEN", gender: "Neutral", lastClosing: 40000, sigma: 0.15 },
  ];
  const s = { jeeMainRank: 9000, categoryRank: null, jeeAdvancedRank: null, category: "OPEN", gender: "Neutral", homeState: "Kerala" };
  it("uses the right quota for out-of-state students", () => {
    expect(bestAt(s, rows, { state: "Tamil Nadu", josaaType: "NIT" })!.programmeId).toBe("civ");
  });
  it("prefers the student's course when it is in reach", () => {
    expect(bestAt({ ...s, jeeMainRank: 3200, branches: ["Computer Science"] }, rows, { state: "Tamil Nadu", josaaType: "NIT" })!.programmeId).toBe("cse");
  });
});

describe("Razorpay signatures", async () => {
  process.env.RAZORPAY_KEY_SECRET = "test_secret";
  process.env.RAZORPAY_WEBHOOK_SECRET = "hook_secret";
  const { verifyPaymentSignature, verifyWebhookSignature } = await import("../lib/payments/razorpay");
  it("accepts a correct checkout signature and rejects a tampered one", () => {
    const sig = createHmac("sha256", "test_secret").update("order_1|pay_1").digest("hex");
    expect(verifyPaymentSignature("order_1", "pay_1", sig)).toBe(true);
    expect(verifyPaymentSignature("order_1", "pay_2", sig)).toBe(false);
  });
  it("checks webhook bodies", () => {
    const body = JSON.stringify({ event: "payment.captured" });
    expect(verifyWebhookSignature(body, createHmac("sha256", "hook_secret").update(body).digest("hex"))).toBe(true);
    expect(verifyWebhookSignature(body + " ", createHmac("sha256", "hook_secret").update(body).digest("hex"))).toBe(false);
  });
});

describe("offer-acceptance learner", async () => {
  const { fit, acceptProbability } = await import("../lib/yield");
  it("learns that a bigger scholarship raises acceptance", () => {
    // Generated in the test only: acceptance driven by scholarship.
    const X: number[][] = [];
    const y: number[] = [];
    for (let i = 0; i < 400; i++) {
      const sch = (i % 20) / 10; // 0 to 1.9 lakh
      X.push([0.6, i % 2, 0, sch, 0, 0]);
      y.push(sch + ((i * 37) % 10) / 10 > 1.2 ? 1 : 0);
    }
    const m = fit(X, y);
    expect(m.w[3]!).toBeGreaterThan(0.5);
    expect(m.auc!).toBeGreaterThan(0.8);
    const base = { institutionType: "NIT", branchMatch: true, homeState: false, netFeeInr: null, budgetInr: null, rank: null, closingRank: null };
    expect(acceptProbability(m, { ...base, scholarshipInr: 150000 })).toBeGreaterThan(acceptProbability(m, { ...base, scholarshipInr: 0 }));
    expect(acceptProbability(m, { ...base, scholarshipInr: 150000 }, [5])).toBeLessThan(acceptProbability(m, { ...base, scholarshipInr: 150000 }));
  });
});
