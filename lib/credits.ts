import "server-only";

import { db } from "@/lib/db";

/** Connect Credit packs. One credit unlocks one student's contact details, only after that student agreed to share them. */
export const PACKS = {
  starter: { id: "starter", name: "Starter", credits: 5, pricePaise: 100_000, note: "Try Seatwise with a handful of students" },
  growth: { id: "growth", name: "Growth", credits: 25, pricePaise: 450_000, note: "₹180 per contact, 10% off" },
  season: { id: "season", name: "Season", credits: 100, pricePaise: 1_500_000, note: "₹150 per contact for the admission season" },
} as const;
export type PackId = keyof typeof PACKS;

export const CREDIT_BACK_HOURS = 48;
export const WEEKLY_OFFER_CAP = Number(process.env.OFFER_WEEKLY_CAP) || 100;
export const MAX_ACTIVE_OFFERS_PER_STUDENT = 10;

export async function creditBalance(institutionId: string) {
  const r = await db.creditLedger.aggregate({ where: { institutionId }, _sum: { delta: true } });
  return r._sum.delta ?? 0;
}

/** Respect Score: share of rated contacts that students marked helpful. Paused below 60% with 5+ ratings. */
export async function respectScore(institutionId: string) {
  const ratings = await db.contactRating.groupBy({ by: ["rating"], where: { consent: { institutionId } }, _count: true });
  const n = ratings.reduce((a, r) => a + r._count, 0);
  const helpful = ratings.find((r) => r.rating === "HELPFUL")?._count ?? 0;
  const spam = ratings.find((r) => r.rating === "SPAM")?._count ?? 0;
  const score = n ? helpful / n : null;
  return { n, helpful, spam, score, paused: n >= 5 && (score ?? 1) < 0.6 };
}
