/**
 * Offer-acceptance model: pure functions shared by server and browser.
 * The weights are learned from Seatwise's own answered offers (lib/yield-model.ts). Until enough real offers
 * have been answered, there is no model and no number is shown.
 */
export type OfferFeatures = {
  institutionType: string | null; // IIT, NIT, IIIT, GFTI, or null for non-JoSAA
  branchMatch: boolean;
  homeState: boolean;
  scholarshipInr: number;
  netFeeInr: number | null;
  budgetInr: number | null;
  rank: number | null;
  closingRank: number | null;
};

export const FEATURES = ["prestige", "branch_match", "home_state", "scholarship_lakh", "over_budget_lakh", "rank_margin"] as const;
export type Weights = { intercept: number; w: number[]; mean: number[]; sd: number[]; n: number; positives: number; auc: number | null; trainedAt: string };

const PRESTIGE: Record<string, number> = { IIT: 1, NIT: 0.6, IIIT: 0.5, GFTI: 0.3 };

export function featureVector(f: OfferFeatures): number[] {
  const overBudget = f.netFeeInr != null && f.budgetInr != null ? Math.max(0, f.netFeeInr - f.budgetInr) / 1e5 : 0;
  const margin = f.rank && f.closingRank ? Math.max(-3, Math.min(3, Math.log(f.closingRank / f.rank))) : 0;
  return [PRESTIGE[f.institutionType ?? ""] ?? 0.2, +f.branchMatch, +f.homeState, f.scholarshipInr / 1e5, overBudget, margin];
}

export function utility(m: Weights, f: OfferFeatures) {
  const x = featureVector(f);
  return m.intercept + x.reduce((a, v, i) => a + m.w[i]! * ((v - m.mean[i]!) / (m.sd[i]! || 1)), 0);
}

/**
 * P(this offer is accepted). Other open offers in the student's wallet compete for the same "yes":
 * P = e^u / (1 + e^u + Σ e^{u_k}). With an empty wallet this is the ordinary logistic probability.
 */
export function acceptProbability(m: Weights, f: OfferFeatures, competitorUtilities: number[] = []) {
  const u = Math.exp(Math.min(30, utility(m, f)));
  const others = competitorUtilities.reduce((a, x) => a + Math.exp(Math.min(30, x)), 0);
  return u / (1 + u + others);
}

/** L2-regularised logistic regression on standardised features, fitted by batch gradient descent. */
export function fit(X: number[][], y: number[], lambda = 0.1, steps = 600, lr = 0.3): Weights {
  const d = FEATURES.length;
  const mean = Array.from({ length: d }, (_, j) => X.reduce((a, r) => a + r[j]!, 0) / X.length);
  const sd = Array.from({ length: d }, (_, j) => Math.sqrt(X.reduce((a, r) => a + (r[j]! - mean[j]!) ** 2, 0) / X.length) || 1);
  const Z = X.map((r) => r.map((v, j) => (v - mean[j]!) / sd[j]!));
  let b = Math.log((y.reduce((a, v) => a + v, 0) + 1) / (y.length - y.reduce((a, v) => a + v, 0) + 1));
  const w = new Array<number>(d).fill(0);
  for (let s = 0; s < steps; s++) {
    const gw = new Array<number>(d).fill(0);
    let gb = 0;
    for (let i = 0; i < Z.length; i++) {
      const p = 1 / (1 + Math.exp(-(b + Z[i]!.reduce((a, v, j) => a + v * w[j]!, 0))));
      const e = p - y[i]!;
      gb += e;
      for (let j = 0; j < d; j++) gw[j]! += e * Z[i]![j]!;
    }
    b -= (lr * gb) / Z.length;
    for (let j = 0; j < d; j++) w[j]! -= lr * (gw[j]! / Z.length + lambda * w[j]! / Z.length);
  }
  const scores = Z.map((z) => b + z.reduce((a, v, j) => a + v * w[j]!, 0));
  return { intercept: b, w, mean, sd, n: X.length, positives: y.reduce((a, v) => a + v, 0), auc: auc(scores, y), trainedAt: new Date().toISOString() };
}

/** Area under the ROC curve: the chance a random accepted offer scores above a random declined one. */
export function auc(scores: number[], y: number[]) {
  const pos = scores.filter((_, i) => y[i] === 1);
  const neg = scores.filter((_, i) => y[i] === 0);
  if (!pos.length || !neg.length) return null;
  let wins = 0;
  for (const p of pos) for (const n of neg) wins += p > n ? 1 : p === n ? 0.5 : 0;
  return Math.round((wins / (pos.length * neg.length)) * 1000) / 1000;
}
