import { familyOf } from "./branches";
import { admitChance } from "./chance";

/** Best admission chance a student has at one institution, from that institution's forecast rows. Pure, for bulk use. */
export type FRow = { programmeId: string; branch: string; quota: string; seatType: string; gender: string; lastClosing: number; sigma: number };
export type Stu = { jeeMainRank: number | null; categoryRank: number | null; jeeAdvancedRank: number | null; category: string; gender: string; homeState: string | null };

/** Prefers programmes in the student's chosen course families; falls back to any programme. */
export function bestAt(s: Stu & { branches?: string[] }, rows: FRow[], inst: { state: string; josaaType: string | null }) {
  if (s.branches?.length) {
    const preferred = rows.filter((r) => s.branches!.includes(familyOf(r.branch)));
    const hit = bestAmong(s, preferred, inst);
    if (hit && hit.chance >= 0.05) return hit;
  }
  return bestAmong(s, rows, inst);
}

function bestAmong(s: Stu, rows: FRow[], inst: { state: string; josaaType: string | null }) {
  let best: { programmeId: string; branch: string; chance: number } | null = null;
  for (const r of rows) {
    if (r.seatType !== "OPEN" && r.seatType !== s.category) continue;
    if (r.gender === "Female" && s.gender !== "Female") continue;
    if (r.quota === "HS" && inst.state !== s.homeState) continue;
    if (r.quota === "OS" && inst.state === s.homeState) continue;
    const rank = inst.josaaType === "IIT" ? s.jeeAdvancedRank : r.seatType === "OPEN" ? s.jeeMainRank : s.categoryRank;
    if (!rank) continue;
    const chance = admitChance(rank, r.lastClosing, r.sigma);
    if (!best || chance > best.chance) best = { programmeId: r.programmeId, branch: r.branch, chance };
  }
  return best;
}
