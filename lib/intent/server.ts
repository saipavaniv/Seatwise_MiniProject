import "server-only";

import { cookies } from "next/headers";

import { db } from "@/lib/db";

import { EVENT_WEIGHTS, scoreIntent, type IntentType } from "./engine";

export const CONSENT_COOKIE = "sw_consent";
export const AID_COOKIE = "sw_aid";

export type CookieChoice = { personalise: boolean; analytics: boolean };

export async function readConsent(): Promise<CookieChoice | null> {
  const raw = (await cookies()).get(CONSENT_COOKIE)?.value;
  if (!raw) return null;
  const [p, a] = raw.split(".");
  return { personalise: p === "p1", analytics: a === "a1" };
}

/** Record an intent event if, and only if, the visitor allowed personalisation. */
export async function recordIntent(
  type: IntentType,
  data: { userId?: string | null; institutionId?: string | null; programmeId?: string | null; branch?: string | null; state?: string | null },
) {
  const jar = await cookies();
  const consent = await readConsent();
  const aid = jar.get(AID_COOKIE)?.value;
  if (!consent?.personalise || !aid) return false;
  if (data.userId) {
    // Minors are not tracked unless a guardian approved.
    const sp = await db.studentProfile.findUnique({ where: { userId: data.userId }, select: { isMinor: true, guardianApprovedAt: true } });
    if (sp?.isMinor && !sp.guardianApprovedAt) return false;
  }
  await db.intentEvent.create({
    data: {
      anonymousId: aid,
      userId: data.userId ?? null,
      type,
      weight: EVENT_WEIGHTS[type],
      institutionId: data.institutionId ?? null,
      programmeId: data.programmeId ?? null,
      branch: data.branch ?? null,
      state: data.state ?? null,
    },
  });
  return true;
}

/** On sign-in, attach the anonymous history from this browser to the account (the "merge" step). */
export async function mergeAnonymousHistory(userId: string) {
  const aid = (await cookies()).get(AID_COOKIE)?.value;
  if (!aid) return 0;
  const r = await db.intentEvent.updateMany({ where: { anonymousId: aid, userId: null }, data: { userId } });
  return r.count;
}

export async function intentFor(where: { userId?: string; anonymousId?: string }) {
  const since = new Date(Date.now() - 120 * 86_400_000);
  const or = [where.userId ? { userId: where.userId } : null, where.anonymousId ? { anonymousId: where.anonymousId } : null].filter(Boolean) as object[];
  if (!or.length) return scoreIntent([]);
  const events = await db.intentEvent.findMany({
    where: { OR: or, createdAt: { gte: since } },
    select: { type: true, weight: true, branch: true, state: true, institutionId: true, createdAt: true },
    take: 5000,
    orderBy: { createdAt: "desc" },
  });
  return scoreIntent(events);
}

export async function currentAnonymousId() {
  return (await cookies()).get(AID_COOKIE)?.value ?? null;
}
