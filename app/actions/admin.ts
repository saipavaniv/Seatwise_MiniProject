"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { audit, notify } from "@/lib/audit";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { recomputeScore } from "@/lib/student";

export async function decideMember(memberId: string, decision: "APPROVED" | "REJECTED", note?: string) {
  const admin = await requireRole("admin", "/admin/approvals");
  const m = await db.institutionMember.update({ where: { id: memberId }, data: { status: decision, note: note ?? null, decidedBy: admin.id, decidedAt: new Date() }, include: { institution: true } });
  if (decision === "APPROVED") await db.institution.update({ where: { id: m.institutionId }, data: { onSeatwise: true } });
  await audit(admin.id, `institution.member_${decision.toLowerCase()}`, "InstitutionMember", memberId, { institution: m.institution.aisheCode });
  await notify(m.userId, "approval", decision === "APPROVED" ? "Your college account is approved" : "Your college claim was not approved", decision === "APPROVED" ? `You can now act for ${m.institution.name}.` : (note ?? "Contact support for details."), "/desk");
  revalidatePath("/admin/approvals");
}

export async function grantCredits(institutionId: string, credits: number, note: string) {
  const admin = await requireRole("admin", "/admin/payments");
  if (!Number.isInteger(credits) || credits === 0 || Math.abs(credits) > 500) return;
  await db.creditLedger.create({ data: { institutionId, delta: credits, reason: credits > 0 ? "GRANT" : "REVERSAL", refId: `admin_${Date.now()}`, note: note.slice(0, 200), createdById: admin.id } });
  await audit(admin.id, "credits.granted", "Institution", institutionId, { credits, note });
  revalidatePath("/admin/payments");
}

export async function markRecordChecked(recordId: string) {
  const admin = await requireRole("admin", "/admin/students");
  const r = await db.studentRecord.update({ where: { id: recordId }, data: { status: "CHECKED", checkedAt: new Date() } });
  await recomputeScore(r.studentId);
  await audit(admin.id, "record.checked", "StudentRecord", recordId);
  await notify(r.studentId, "record", "Document checked", `${r.label} was checked by Seatwise. Your score was updated.`, "/me/profile");
  revalidatePath("/admin/students");
}

const EventSchema = z.array(
  z.object({
    label: z.string().min(1).max(60),
    kind: z.enum(["apply", "exam"]),
    start: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, "Dates are YYYY-MM-DD, or YYYY-MM for an expected month"),
    end: z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/).optional(),
    approx: z.boolean().optional(),
  }),
).max(12);

/** Correct an exam's dates or marks rule. The page shows the new "last checked" date to everyone. */
export async function updateExam(form: FormData) {
  const admin = await requireRole("admin", "/admin/exams");
  const id = String(form.get("id"));
  let events: z.output<typeof EventSchema>;
  try {
    events = EventSchema.parse(JSON.parse(String(form.get("events") ?? "[]")));
  } catch (e) {
    redirect(`/admin/exams?error=${encodeURIComponent(id)}&why=${encodeURIComponent(e instanceof z.ZodError ? (e.issues[0]?.message ?? "Invalid") : "Not valid JSON")}#${id}`);
  }
  const n = (k: string) => (form.get(k) === "" || form.get(k) == null ? null : Number(form.get(k)));
  const source = String(form.get("source") ?? "").trim();
  const before = await db.exam.findUniqueOrThrow({ where: { id } });
  await db.exam.update({
    where: { id },
    data: {
      events, minGeneral: n("minGeneral"), minReserved: n("minReserved"), website: String(form.get("website") || before.website),
      marksNote: String(form.get("marksNote") ?? "").trim() || null, verifiedAt: new Date(), updatedById: admin.id,
      sources: source && !before.sources.includes(source) ? [source, ...before.sources].slice(0, 6) : before.sources,
    },
  });
  await audit(admin.id, "exam.updated", "Exam", id, { events: events.length, source: source || null });
  revalidateTag("exams", "max");
  revalidatePath("/exams");
  redirect(`/admin/exams?saved=${id}#${id}`);
}
