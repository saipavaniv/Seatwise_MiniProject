import "server-only";

import { db } from "@/lib/db";

export const GUARDIAN_LINK_DAYS = 14;

/** The profile behind an approval link, if the link is still valid (unused and at most 14 days old). */
export async function profileForGuardianToken(token: string) {
  const sp = await db.studentProfile.findUnique({ where: { guardianToken: token }, select: { userId: true, guardianLinkSentAt: true, user: { select: { name: true } } } });
  if (!sp) return null;
  if (sp.guardianLinkSentAt && Date.now() - sp.guardianLinkSentAt.getTime() > GUARDIAN_LINK_DAYS * 86_400_000) return null;
  return sp;
}
