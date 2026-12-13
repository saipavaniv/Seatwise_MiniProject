/**
 * Intent Engine: turns first-party browsing events into interest scores.
 *
 *   S(x) = Σ w(e) · exp(−ln2 · age(e) / H)        H = half-life (14 days)
 *
 * Weights reflect how much an action says about intent. Its accuracy is measured live on real users in
 * Admin → Intent Engine: for signed-in students with stated courses, how often the top inferred course matches.
 * Runs only for visitors who allowed personalisation in the cookie banner, and never for under-18s
 * without a guardian's approval.
 */
export const EVENT_WEIGHTS = {
  view_college: 1,
  view_programme: 1,
  filter: 2,
  predict: 3,
  compare: 4,
  save: 5,
  apply_link: 8,
} as const;
export type IntentType = keyof typeof EVENT_WEIGHTS;
export const HALF_LIFE_DAYS = 14;

export type IntentEventLite = { type: string; weight: number; branch: string | null; state: string | null; institutionId: string | null; createdAt: Date };
export type Scored = { key: string; score: number };
export type IntentProfile = { branches: Scored[]; states: Scored[]; institutions: Scored[]; events: number; strength: "none" | "light" | "clear" | "strong" };

export function decay(ageDays: number, halfLife = HALF_LIFE_DAYS) {
  return Math.exp((-Math.LN2 * Math.max(0, ageDays)) / halfLife);
}

export function scoreIntent(events: IntentEventLite[], now = new Date()): IntentProfile {
  const acc = { branches: new Map<string, number>(), states: new Map<string, number>(), institutions: new Map<string, number>() };
  for (const e of events) {
    const s = e.weight * decay((now.getTime() - e.createdAt.getTime()) / 86_400_000);
    if (e.branch) acc.branches.set(e.branch, (acc.branches.get(e.branch) ?? 0) + s);
    if (e.state) acc.states.set(e.state, (acc.states.get(e.state) ?? 0) + s);
    if (e.institutionId) acc.institutions.set(e.institutionId, (acc.institutions.get(e.institutionId) ?? 0) + s);
  }
  const top = (m: Map<string, number>) =>
    [...m.entries()].map(([key, score]) => ({ key, score: Math.round(score * 10) / 10 })).sort((a, b) => b.score - a.score);
  const branches = top(acc.branches);
  const total = branches.reduce((a, b) => a + b.score, 0);
  const strength = total === 0 ? "none" : total < 5 ? "light" : total < 20 ? "clear" : "strong";
  return { branches, states: top(acc.states), institutions: top(acc.institutions), events: events.length, strength };
}

/** Interest a student shows in one institution, as a coarse band (colleges never see raw events). */
export function interestBand(score: number | undefined): "High" | "Medium" | "Low" | null {
  if (!score) return null;
  if (score >= 8) return "High";
  if (score >= 3) return "Medium";
  return "Low";
}
