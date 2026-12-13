import "server-only";

import { db } from "@/lib/db";
import { familyOf } from "@/lib/recommend/branches";

import { featureVector, fit, type Weights } from "./yield";

/**
 * Learns offer-acceptance weights from real, answered offers on Seatwise (accepted = 1; declined or expired = 0).
 * L2-regularised logistic regression on standardised features, fitted by gradient descent, re-fitted at most hourly.
 * Needs at least MIN_OFFERS answered offers with both outcomes present; before that it returns null.
 */
export const MIN_OFFERS = 40;
const caches = new Map<boolean, { at: number; model: Weights | null; n: number }>();

/** Real colleges get a model trained on real offers only; demo colleges get one trained on the demo's sample offers. */
export async function acceptanceModel(demo = false): Promise<{ model: Weights | null; answered: number }> {
  const cache = caches.get(demo);
  if (cache && Date.now() - cache.at < 3_600_000) return { model: cache.model, answered: cache.n };
  const offers = await db.offer.findMany({
    where: { status: { in: ["ACCEPTED", "DECLINED", "EXPIRED"] }, institution: { isDemo: demo } },
    select: {
      status: true, scholarshipInr: true, netFeeInr: true,
      institution: { select: { josaaType: true, state: true } },
      programme: { select: { branch: true, forecasts: { where: { seatType: "OPEN", gender: "Neutral" }, select: { lastClosing: true }, take: 1 } } },
      student: { select: { branches: true, homeState: true, budgetInr: true, jeeMainRank: true } },
    },
    take: 20000,
  });
  const X = offers.map((o) =>
    featureVector({
      institutionType: o.institution.josaaType, branchMatch: !!o.programme && o.student.branches.includes(familyOf(o.programme.branch)),
      homeState: o.institution.state === o.student.homeState, scholarshipInr: o.scholarshipInr, netFeeInr: o.netFeeInr, budgetInr: o.student.budgetInr,
      rank: o.student.jeeMainRank, closingRank: o.programme?.forecasts[0]?.lastClosing ?? null,
    }),
  );
  const y = offers.map((o) => (o.status === "ACCEPTED" ? 1 : 0));
  const positives = y.reduce<number>((a, b) => a + b, 0);
  const model = X.length >= MIN_OFFERS && positives >= 5 && positives <= X.length - 5 ? fit(X, y) : null;
  caches.set(demo, { at: Date.now(), model, n: X.length });
  return { model, answered: X.length };
}
