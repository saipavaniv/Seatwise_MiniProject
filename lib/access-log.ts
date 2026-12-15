import "server-only";

import { db } from "@/lib/db";
import { titleCase } from "@/lib/utils";

export type AccessEntry = { at: Date; who: string; what: string; kind: "college" | "seatwise" | "you" };

const FIELD = { name: "name", email: "email", phone: "phone number", marks: "exact marks and ranks", city: "city" } as Record<string, string>;

/**
 * Everything that opened a student's personal data, newest first: colleges opening their contact
 * details, Seatwise reviewers opening or checking an uploaded marksheet, and the student's own exports.
 * Admins cannot open phone numbers at all, so they never appear here for that.
 */
export async function accessLog(userId: string): Promise<AccessEntry[]> {
  const [unlocks, records] = await Promise.all([
    db.unlock.findMany({ where: { studentId: userId }, orderBy: { createdAt: "desc" }, take: 50, include: { consent: { select: { fieldsShared: true, institution: { select: { name: true } } } } } }),
    db.studentRecord.findMany({ where: { studentId: userId }, select: { id: true, label: true } }),
  ]);
  const recordLabel = new Map(records.map((r) => [r.id, r.label]));
  const audits = await db.auditLog.findMany({
    where: {
      OR: [
        { entity: "StudentRecord", entityId: { in: [...recordLabel.keys()] }, action: { in: ["record.viewed", "record.checked"] } },
        { entity: "User", entityId: userId, action: "data.exported" },
        { entity: "StudentProfile", entityId: userId, action: { in: ["guardian.approved", "guardian.declined"] } },
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const out: AccessEntry[] = unlocks.map((u) => ({
    at: u.createdAt,
    who: titleCase(u.consent.institution.name),
    what: `opened your ${u.consent.fieldsShared.map((f) => FIELD[f] ?? f).join(", ")}, after you said yes`,
    kind: "college",
  }));
  for (const a of audits) {
    if (a.action === "record.viewed") out.push({ at: a.createdAt, who: "A Seatwise reviewer", what: `opened your uploaded ${recordLabel.get(a.entityId!) ?? "document"} to verify it`, kind: "seatwise" });
    else if (a.action === "record.checked") out.push({ at: a.createdAt, who: "A Seatwise reviewer", what: `marked your ${recordLabel.get(a.entityId!) ?? "document"} as checked`, kind: "seatwise" });
    else if (a.action === "data.exported") out.push({ at: a.createdAt, who: "You", what: "downloaded a copy of all your data", kind: "you" });
    else out.push({ at: a.createdAt, who: "Your parent or guardian", what: a.action === "guardian.approved" ? "approved your profile" : "did not approve your profile", kind: "you" });
  }
  return out.sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 50);
}
