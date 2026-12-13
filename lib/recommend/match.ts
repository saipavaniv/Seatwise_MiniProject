import "server-only";

import { db } from "@/lib/db";

import { admitChance, bandOf, type Band } from "./chance";
import { familyOf } from "./branches";

/**
 * Rank-to-seat matching against JoSAA forecasts. Neutral by construction: this file may not import
 * payments or credits (lint rule), and no field a college can pay for is read here.
 */
export type Candidate = {
  rankMain?: number | null; // JEE Main CRL
  categoryRank?: number | null;
  rankAdvanced?: number | null; // JEE Advanced, for IITs
  category: string; // OPEN, EWS, OBC-NCL, SC, ST
  gender: string; // Neutral or Female
  homeState?: string | null;
};

export type Match = {
  programmeId: string;
  programme: string;
  branch: string;
  family: string;
  degree: string | null;
  institutionId: string;
  institution: string;
  slug: string;
  state: string;
  city: string | null;
  type: string | null;
  nirfRank: number | null;
  quota: string;
  seatType: string;
  pool: string;
  rankUsed: number;
  rankKind: "JEE Main CRL" | "JEE Main category rank" | "JEE Advanced";
  lastClosing: number;
  p10: number;
  p90: number;
  sigma: number;
  chance: number;
  band: Band | null;
};

type FRow = {
  programmeId: string; quota: string; seatType: string; gender: string; lastClosing: number; p10: number; p90: number; sigma: number;
  programme: { name: string; branch: string; degreeShort: string | null; institution: { id: string; name: string; slug: string; state: string; city: string | null; josaaType: string | null; nirfRank: number | null } };
};

export async function matchesFor(c: Candidate, opts: { institutionId?: string } = {}): Promise<Match[]> {
  const seatTypes = c.category === "OPEN" ? ["OPEN"] : ["OPEN", c.category];
  const pools = c.gender === "Female" ? ["Neutral", "Female"] : ["Neutral"];
  const rows = (await db.forecast.findMany({
    where: { seatType: { in: seatTypes }, gender: { in: pools }, ...(opts.institutionId ? { programme: { institutionId: opts.institutionId } } : {}) },
    select: {
      programmeId: true, quota: true, seatType: true, gender: true, lastClosing: true, p10: true, p90: true, sigma: true,
      programme: { select: { name: true, branch: true, degreeShort: true, institution: { select: { id: true, name: true, slug: true, state: true, city: true, josaaType: true, nirfRank: true } } } },
    },
  })) as FRow[];

  const best = new Map<string, Match>();
  for (const r of rows) {
    const inst = r.programme.institution;
    // Quota: AI for IITs/IIITs/most GFTIs; NITs split Home State / Other State.
    if (r.quota === "HS" && inst.state !== c.homeState) continue;
    if (r.quota === "OS" && inst.state === c.homeState) continue;
    const isIIT = inst.josaaType === "IIT";
    let rank: number | null | undefined;
    let rankKind: Match["rankKind"];
    if (isIIT) {
      rank = c.rankAdvanced;
      rankKind = "JEE Advanced";
    } else if (r.seatType === "OPEN") {
      rank = c.rankMain;
      rankKind = "JEE Main CRL";
    } else {
      rank = c.categoryRank;
      rankKind = "JEE Main category rank";
    }
    if (!rank) continue;
    const chance = admitChance(rank, r.lastClosing, r.sigma);
    const prev = best.get(r.programmeId);
    if (prev && prev.chance >= chance) continue;
    best.set(r.programmeId, {
      programmeId: r.programmeId,
      programme: r.programme.name,
      branch: r.programme.branch,
      family: familyOf(r.programme.branch),
      degree: r.programme.degreeShort,
      institutionId: inst.id,
      institution: inst.name,
      slug: inst.slug,
      state: inst.state,
      city: inst.city,
      type: inst.josaaType,
      nirfRank: inst.nirfRank,
      quota: r.quota,
      seatType: r.seatType,
      pool: r.gender,
      rankUsed: rank,
      rankKind,
      lastClosing: r.lastClosing,
      p10: r.p10,
      p90: r.p90,
      sigma: r.sigma,
      chance,
      band: bandOf(chance),
    });
  }
  return [...best.values()];
}

export type Prefs = { branches?: string[]; states?: string[] };

/** Fit to stated (and inferred) preferences: 0..1. Used only to order options of similar chance. */
export function prefFit(m: Match, prefs: Prefs, inferred: string[] = []) {
  let s = 0;
  if (prefs.branches?.length) s += prefs.branches.includes(m.family) ? 0.6 : 0;
  else if (inferred.includes(m.family)) s += 0.4;
  if (prefs.states?.length && prefs.states.includes(m.state)) s += 0.25;
  if (m.nirfRank) s += 0.15 * (1 - Math.min(m.nirfRank, 100) / 100);
  return s;
}

/**
 * Top five: two Safe, two Target, one Reach where available, each the best preference fit in its band.
 * One programme per institution, so the five are five real choices.
 */
export function topFive(all: Match[], prefs: Prefs, inferred: string[] = []) {
  const wanted = prefs.branches?.length ? all.filter((m) => prefs.branches!.includes(m.family)) : all;
  const pool = wanted.length >= 5 ? wanted : all;
  const pick = (band: Band, n: number, taken: Set<string>) =>
    pool
      .filter((m) => m.band === band && !taken.has(m.institutionId))
      .sort((a, b) => prefFit(b, prefs, inferred) - prefFit(a, prefs, inferred) || b.chance - a.chance)
      .slice(0, n)
      .map((m) => (taken.add(m.institutionId), m));
  const taken = new Set<string>();
  const out = [...pick("safe", 2, taken), ...pick("target", 2, taken), ...pick("reach", 1, taken)];
  // Fill gaps (for example no Reach option exists) from whatever band has more.
  for (const band of ["target", "safe", "reach"] as Band[]) if (out.length < 5) out.push(...pick(band, 5 - out.length, taken));
  return out;
}
