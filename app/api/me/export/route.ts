import { NextResponse } from "next/server";

import { audit } from "@/lib/audit";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import { decryptField } from "@/lib/field-crypto";

/** Right to access (DPDP Act s.11): everything we hold about the signed-in student, as JSON. */
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  const id = session.user.id;
  const [user, profile, offers, consents, events, notifications] = await Promise.all([
    db.user.findUnique({ where: { id }, select: { name: true, email: true, createdAt: true, role: true } }),
    db.studentProfile.findUnique({ where: { userId: id }, include: { records: { omit: { fileData: true } }, exams: true } }),
    db.offer.findMany({ where: { studentId: id }, include: { institution: { select: { name: true } } } }),
    db.consent.findMany({ where: { studentId: id }, include: { institution: { select: { name: true } }, unlock: true, messages: true } }),
    db.intentEvent.findMany({ where: { userId: id }, select: { type: true, branch: true, state: true, institutionId: true, createdAt: true } }),
    db.notification.findMany({ where: { userId: id } }),
  ]);
  await audit(id, "data.exported", "User", id);
  const { guardianToken: _t, ...rest } = profile ?? ({} as Record<string, unknown>);
  const safeProfile = profile ? { ...rest, phone: decryptField(profile.phone, id) } : rest;
  const reports = await db.report.findMany({ where: { studentId: id }, include: { institution: { select: { name: true } } } });
  return new NextResponse(JSON.stringify({ exportedAt: new Date(), user, profile: safeProfile, offers, consents, reports, events, notifications }, null, 2), {
    headers: { "content-type": "application/json", "content-disposition": 'attachment; filename="seatwise-my-data.json"' },
  });
}
