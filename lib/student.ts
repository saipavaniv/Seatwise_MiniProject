import "server-only";

import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { seatwiseScore } from "@/lib/score";

export async function recomputeScore(userId: string) {
  const sp = await db.studentProfile.findUnique({
    where: { userId },
    include: { records: { select: { status: true } }, exams: { include: { exam: { select: { name: true, scoreKind: true, scoreMax: true } } } } },
  });
  if (!sp) return null;
  const b = seatwiseScore({
    jeeMainRank: sp.jeeMainRank,
    jeeMainPercentile: sp.jeeMainPercentile,
    class12Percent: sp.class12Percent,
    rankIsPredicted: sp.rankIsPredicted,
    exams: sp.exams.map((e) => ({ examId: e.examId, name: e.exam.name, scoreKind: e.exam.scoreKind, score: e.score, scoreMax: e.exam.scoreMax })),
    records: sp.records,
    complete: { phone: !!sp.phone, prefs: sp.courses.length > 0 || sp.branches.length > 0, budget: !!sp.budgetInr, city: !!sp.city },
  });
  await db.studentProfile.update({ where: { userId }, data: { score: b.total, scoreBreakdown: b as unknown as Prisma.InputJsonValue } });
  return b;
}

/** A minor can be found by colleges, and tracked, only after a guardian approves. */
export const canBeDiscovered = (sp: { isMinor: boolean; guardianApprovedAt: Date | null }) => !sp.isMinor || !!sp.guardianApprovedAt;

export const SHARE_FIELDS = [
  { key: "name", label: "Full name" },
  { key: "email", label: "Email address" },
  { key: "phone", label: "Phone number" },
  { key: "marks", label: "Exact ranks and marks" },
  { key: "city", label: "City and home state" },
] as const;
export type ShareField = (typeof SHARE_FIELDS)[number]["key"];

export function receiptNo() {
  const d = new Date();
  return `SW-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
}
