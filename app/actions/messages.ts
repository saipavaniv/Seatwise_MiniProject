"use server";

import { revalidatePath } from "next/cache";

import { audit, notify } from "@/lib/audit";
import { requireUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";

/** Chat opens only under a live, unlocked consent. Either side can write; the student can close it by withdrawing. */
export async function sendMessage(consentId: string, body: string) {
  const user = await requireUser();
  const text = body.trim().slice(0, 2000);
  if (!text) return { ok: false };
  const consent = await db.consent.findUnique({ where: { id: consentId }, include: { unlock: true, institution: { include: { members: { where: { status: "APPROVED" } } } } } });
  if (!consent?.unlock || consent.withdrawnAt || consent.expiresAt < new Date()) return { ok: false, error: "This conversation is closed." };
  const isStudent = consent.studentId === user.id;
  const isCollege = consent.institution.members.some((m) => m.userId === user.id);
  if (!isStudent && !isCollege) return { ok: false };
  await db.message.create({ data: { consentId, senderId: user.id, fromRole: isStudent ? "student" : "institution", body: text } });
  if (isStudent) for (const m of consent.institution.members) await notify(m.userId, "message", "New message from a student", text.slice(0, 120), `/desk/contacts/${consentId}`);
  else await notify(consent.studentId, "message", `Message from ${consent.institution.name}`, text.slice(0, 120), `/me/contacts/${consentId}`);
  await audit(user.id, "message.sent", "Consent", consentId);
  revalidatePath(isStudent ? `/me/contacts/${consentId}` : `/desk/contacts/${consentId}`);
  return { ok: true };
}

export async function markNotificationsRead() {
  const user = await requireUser();
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  revalidatePath("/", "layout");
}
