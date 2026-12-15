"use server";

import { randomBytes } from "node:crypto";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { audit, notify } from "@/lib/audit";
import { requireRole, requireUser } from "@/lib/auth/guards";
import { CREDIT_BACK_HOURS } from "@/lib/credits";
import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import { checkAboutMe } from "@/lib/about";
import { encryptField } from "@/lib/field-crypto";
import { REPORT_REASONS } from "@/lib/privacy";
import { familiesFor } from "@/lib/courses";
import { CATEGORIES } from "@/lib/recommend/branches";
import { receiptNo, recomputeScore, SHARE_FIELDS } from "@/lib/student";

const fieldKeys = SHARE_FIELDS.map((f) => f.key) as [string, ...string[]];

export async function chooseRole(role: "student" | "institution") {
  const user = await requireUser("/onboarding");
  if (user.role) redirect(user.role === "institution" ? "/desk" : user.role === "admin" ? "/admin" : "/me");
  await db.user.update({ where: { id: user.id }, data: { role } });
  await audit(user.id, "account.role_chosen", "User", user.id, { role });
  redirect(role === "student" ? "/onboarding/student" : "/onboarding/college");
}

const STREAM_KEYS = ["PCM", "PCB", "PCMB", "Commerce", "Arts", "Vocational"] as const;

const ExamPick = z.object({
  examId: z.string().max(40),
  status: z.enum(["planning", "appeared", "result"]),
  score: z.coerce.number().min(0).max(1_500_000).optional(),
});

const Onboarding = z.object({
  class12Status: z.enum(["appearing", "passed"]),
  class12Percent: z.coerce.number().min(0).max(100).optional(),
  class12Board: z.string().max(40).optional(),
  stream: z.enum(STREAM_KEYS),
  category: z.enum(CATEGORIES),
  gender: z.enum(["Neutral", "Female"]),
  homeState: z.string().min(1, "Choose your home state").max(40),
  exams: z.array(ExamPick).max(15),
  jeeMainPercentile: z.coerce.number().min(0).max(100).optional(),
  categoryRank: z.coerce.number().int().min(1).max(1_500_000).optional(),
  courses: z.array(z.string().max(40)).max(8),
  states: z.array(z.string().max(40)).max(8),
  ownershipPref: z.enum(["any", "government", "private"]),
  birthYear: z.coerce.number().int().min(1990).max(2015),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number").optional().or(z.literal("")),
  guardianName: z.string().max(80).optional(),
  guardianEmail: z.string().email("Enter a valid email for your parent or guardian").optional().or(z.literal("")),
  discoverable: z.boolean(),
  aboutMe: z.string().max(400).optional(),
});
export type OnboardingInput = z.output<typeof Onboarding>;

/** JEE results live on the profile too, because the JoSAA chance model reads them there. */
function jeeFields(exams: z.output<typeof ExamPick>[]) {
  const main = exams.find((e) => e.examId === "jee-main");
  const adv = exams.find((e) => e.examId === "jee-advanced");
  return {
    jeeMainRank: main?.status === "result" && main.score ? Math.round(main.score) : null,
    jeeAdvancedRank: adv?.status === "result" && adv.score ? Math.round(adv.score) : null,
    rankIsPredicted: false,
  };
}

async function saveExams(userId: string, exams: z.output<typeof ExamPick>[]) {
  const known = new Set((await db.exam.findMany({ select: { id: true } })).map((e) => e.id));
  const rows = exams.filter((e) => known.has(e.examId));
  await db.$transaction([
    db.studentExam.deleteMany({ where: { studentId: userId, examId: { notIn: rows.map((r) => r.examId) } } }),
    ...rows.map((r) =>
      db.studentExam.upsert({
        where: { studentId_examId: { studentId: userId, examId: r.examId } },
        update: { status: r.status, score: r.status === "result" ? (r.score ?? null) : null },
        create: { studentId: userId, examId: r.examId, status: r.status, score: r.status === "result" ? (r.score ?? null) : null },
      }),
    ),
  ]);
  return rows;
}

async function writeSelfReportedRecords(userId: string) {
  const sp = await db.studentProfile.findUniqueOrThrow({ where: { userId }, include: { exams: { include: { exam: { select: { name: true, scoreLabel: true } } } } } });
  await db.studentRecord.deleteMany({ where: { studentId: userId, status: { in: ["SELF_REPORTED", "PREDICTED"] } } });
  const recs = [
    sp.class12Percent != null ? { kind: "CLASS12", label: `Class 12${sp.class12Status === "appearing" ? " (expected)" : ""}${sp.class12Board ? ` · ${sp.class12Board}` : ""}`, value: `${sp.class12Percent}%`, status: sp.class12Status === "appearing" ? "PREDICTED" : "SELF_REPORTED" } : null,
    sp.jeeMainPercentile != null ? { kind: "JEE_MAIN", label: "JEE Main percentile", value: String(sp.jeeMainPercentile), status: "SELF_REPORTED" } : null,
    ...sp.exams.filter((e) => e.score != null).map((e) => ({ kind: e.examId === "jee-main" ? "JEE_MAIN" : e.examId === "jee-advanced" ? "JEE_ADVANCED" : "EXAM", label: e.exam.scoreLabel ?? e.exam.name, value: String(e.score), status: "SELF_REPORTED" })),
  ].filter(Boolean) as { kind: string; label: string; value: string; status: string }[];
  if (recs.length) await db.studentRecord.createMany({ data: recs.map((r) => ({ ...r, studentId: userId })) });
}

export async function completeOnboarding(input: OnboardingInput) {
  const user = await requireRole("student", "/onboarding/student");
  const parsed = Onboarding.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Please check your answers." };
  const d = parsed.data;
  const isMinor = new Date().getFullYear() - d.birthYear < 18;
  if (isMinor && d.discoverable && !d.guardianEmail) return { ok: false as const, error: "Add a parent or guardian's email so they can approve before colleges see you." };
  if (d.guardianEmail && sameEmail(d.guardianEmail, user.email)) return { ok: false as const, error: "Use your parent or guardian's own email, not yours. The approval link goes only to them." };
  const about = checkAboutMe(d.aboutMe);
  if (!about.ok) return { ok: false as const, error: about.error };
  const guardianToken = isMinor && d.guardianEmail ? randomBytes(18).toString("base64url") : null;
  const data = {
    ...jeeFields(d.exams),
    jeeMainPercentile: d.exams.some((e) => e.examId === "jee-main") ? (d.jeeMainPercentile ?? null) : null,
    categoryRank: d.category === "OPEN" ? null : (d.categoryRank ?? null),
    category: d.category,
    gender: d.gender,
    class12Percent: d.class12Percent ?? null,
    class12Board: d.class12Board ?? null,
    class12Status: d.class12Status,
    stream: d.stream,
    courses: d.courses,
    branches: familiesFor(d.courses),
    states: d.states,
    ownershipPref: d.ownershipPref,
    birthYear: d.birthYear,
    isMinor,
    homeState: d.homeState,
    phone: encryptField(d.phone, user.id),
    guardianName: d.guardianName ?? null,
    guardianEmail: d.guardianEmail || null,
    guardianToken,
    discoverable: d.discoverable,
    aboutMe: about.text,
    autoShare: false,
    shareFields: ["name", "email", "phone"],
    onboardedAt: new Date(),
  };
  await db.studentProfile.upsert({ where: { userId: user.id }, update: data, create: { userId: user.id, ...data } });
  await saveExams(user.id, d.exams);
  await writeSelfReportedRecords(user.id);
  await recomputeScore(user.id);
  await audit(user.id, "student.onboarded", "StudentProfile", user.id, { discoverable: data.discoverable, isMinor, exams: d.exams.map((e) => e.examId) });
  if (guardianToken && data.guardianEmail) await sendGuardianLink(user.id, data.guardianEmail, user.name ?? "Your child", guardianToken);
  return { ok: true as const };
}

const ProfileEdit = z.object({
  class12Status: z.enum(["appearing", "passed"]),
  class12Percent: z.coerce.number().min(0).max(100).optional(),
  stream: z.enum(STREAM_KEYS),
  category: z.enum(CATEGORIES),
  gender: z.enum(["Neutral", "Female"]),
  homeState: z.string().min(1).max(40),
  exams: z.array(ExamPick).max(15),
  jeeMainPercentile: z.coerce.number().min(0).max(100).optional(),
  categoryRank: z.coerce.number().int().min(1).max(1_500_000).optional(),
  courses: z.array(z.string().max(40)).max(8),
  states: z.array(z.string().max(40)).max(8),
  ownershipPref: z.enum(["any", "government", "private"]),
  budgetInr: z.coerce.number().int().min(0).max(5_000_000).optional(),
  wantsScholarship: z.boolean(),
  phone: z.string().regex(/^[6-9]\d{9}$/, "Enter a 10-digit Indian mobile number").optional().or(z.literal("")),
  city: z.string().max(60).optional(),
  aboutMe: z.string().max(400).optional(),
});
export type ProfileEditInput = z.output<typeof ProfileEdit>;

export async function saveProfile(input: ProfileEditInput) {
  const user = await requireRole("student", "/me/profile");
  const parsed = ProfileEdit.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Please check your answers." };
  const d = parsed.data;
  const about = checkAboutMe(d.aboutMe);
  if (!about.ok) return { ok: false as const, error: about.error };
  await db.studentProfile.update({
    where: { userId: user.id },
    data: {
      ...jeeFields(d.exams),
      jeeMainPercentile: d.exams.some((e) => e.examId === "jee-main") ? (d.jeeMainPercentile ?? null) : null,
      categoryRank: d.category === "OPEN" ? null : (d.categoryRank ?? null),
      category: d.category, gender: d.gender, homeState: d.homeState,
      class12Status: d.class12Status, class12Percent: d.class12Percent ?? null, stream: d.stream,
      courses: d.courses, branches: familiesFor(d.courses), states: d.states, ownershipPref: d.ownershipPref,
      budgetInr: d.budgetInr ?? null, wantsScholarship: d.wantsScholarship, phone: encryptField(d.phone, user.id), city: d.city || null, aboutMe: about.text,
    },
  });
  await saveExams(user.id, d.exams);
  await writeSelfReportedRecords(user.id);
  await recomputeScore(user.id);
  await audit(user.id, "student.profile_updated", "StudentProfile", user.id, { exams: d.exams.map((e) => e.examId) });
  revalidatePath("/me");
  return { ok: true as const };
}

export async function toggleSaved(institutionId: string) {
  const user = await requireRole("student");
  const key = { userId_institutionId: { userId: user.id, institutionId } };
  const existing = await db.savedCollege.findUnique({ where: key });
  if (existing) await db.savedCollege.delete({ where: key });
  else await db.savedCollege.create({ data: { userId: user.id, institutionId } });
  revalidatePath("/me");
  return { saved: !existing };
}

export async function updateVisibility(form: FormData) {
  const user = await requireRole("student", "/me/privacy");
  const sp = await db.studentProfile.findUniqueOrThrow({ where: { userId: user.id } });
  const discoverable = form.get("discoverable") === "on";
  const autoShare = discoverable && form.get("autoShare") === "on";
  const shareFields = form.getAll("shareFields").map(String).filter((f) => fieldKeys.includes(f));
  if (sp.isMinor && !sp.guardianApprovedAt && discoverable) redirect("/me/privacy?error=guardian");
  await db.studentProfile.update({ where: { userId: user.id }, data: { discoverable, autoShare, shareFields: shareFields.length ? shareFields : ["name", "email"] } });
  await audit(user.id, "student.visibility_changed", "StudentProfile", user.id, { discoverable, autoShare, shareFields });
  revalidatePath("/me");
  redirect("/me/privacy?saved=1");
}

const MAX_UPLOAD = 2 * 1024 * 1024;
export async function uploadScorecard(form: FormData) {
  const user = await requireRole("student", "/me/profile");
  const file = form.get("file");
  const kind = String(form.get("kind") ?? "OTHER");
  if (!(file instanceof File) || file.size === 0) redirect("/me/profile?error=file");
  if (file.size > MAX_UPLOAD || !["application/pdf", "image/png", "image/jpeg"].includes(file.type)) redirect("/me/profile?error=type");
  const bytes = Buffer.from(await file.arrayBuffer());
  // Check the file really is what it claims to be (magic bytes), not just its declared type.
  const real = bytes.subarray(0, 4).toString("latin1").startsWith("%PDF") ? "application/pdf" : bytes[0] === 0x89 && bytes[1] === 0x50 ? "image/png" : bytes[0] === 0xff && bytes[1] === 0xd8 ? "image/jpeg" : null;
  if (real !== file.type) redirect("/me/profile?error=type");
  const name = `${Date.now()}.${real === "application/pdf" ? "pdf" : real === "image/png" ? "png" : "jpg"}`;
  const label = { JEE_MAIN: "JEE Main scorecard", JEE_ADVANCED: "JEE Advanced scorecard", CLASS12: "Class 12 marksheet", EXAM: "Entrance exam scorecard" }[kind] ?? "Document";
  await db.studentRecord.create({ data: { studentId: user.id, kind, label, value: file.name.slice(0, 80), status: "UPLOADED", fileName: name, fileMime: real, fileData: bytes } });
  await recomputeScore(user.id);
  await audit(user.id, "student.record_uploaded", "StudentRecord", null, { kind });
  revalidatePath("/me/profile");
  redirect("/me/profile?uploaded=1");
}

// ───────────── Offers and consent

export async function markOfferSeen(offerId: string) {
  const user = await requireRole("student");
  await db.offer.updateMany({ where: { id: offerId, studentId: user.id, status: "SENT" }, data: { status: "SEEN", seenAt: new Date() } });
}

const Respond = z.object({ offerId: z.string(), accept: z.boolean(), fields: z.array(z.enum(fieldKeys)).max(5), days: z.union([z.literal(7), z.literal(14), z.literal(30)]) });

export async function respondToOffer(input: z.input<typeof Respond>) {
  const user = await requireRole("student", "/me");
  const parsed = Respond.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: "Something was missing." };
  const { offerId, accept, fields, days } = parsed.data;
  const offer = await db.offer.findFirst({ where: { id: offerId, studentId: user.id }, include: { institution: { include: { members: { where: { status: "APPROVED" } } } } } });
  if (!offer) return { ok: false as const, error: "Offer not found." };
  if (!["SENT", "SEEN"].includes(offer.status) || offer.expiresAt < new Date()) return { ok: false as const, error: "This offer is no longer open." };
  if (accept && fields.length === 0) return { ok: false as const, error: "Choose at least one detail to share." };

  if (!accept) {
    await db.offer.update({ where: { id: offer.id }, data: { status: "DECLINED", respondedAt: new Date() } });
    await audit(user.id, "offer.declined", "Offer", offer.id);
    for (const m of offer.institution.members) await notify(m.userId, "offer", "Offer declined", "A student declined your offer. No credit was used.", "/desk/offers");
    revalidatePath("/me");
    return { ok: true as const };
  }
  const consent = await db.$transaction(async (tx) => {
    await tx.offer.update({ where: { id: offer.id }, data: { status: "ACCEPTED", respondedAt: new Date() } });
    return tx.consent.create({
      data: { receiptNo: receiptNo(), studentId: user.id, institutionId: offer.institutionId, offerId: offer.id, via: "OFFER_ACCEPTED", fieldsShared: fields, expiresAt: new Date(Date.now() + days * 86_400_000) },
    });
  });
  await audit(user.id, "consent.given", "Consent", consent.id, { offerId: offer.id, fields, days });
  for (const m of offer.institution.members)
    await notify(m.userId, "consent", "A student accepted your offer", `They agreed to share ${fields.length} detail(s) for ${days} days. Unlock with one Connect Credit.`, "/desk/contacts");
  revalidatePath("/me");
  return { ok: true as const, receipt: consent.receiptNo };
}

/** Withdraw a consent. If the college unlocked it in the last 48 hours, its credit is returned. */
export async function withdrawConsent(consentId: string) {
  const user = await requireRole("student", "/me/privacy");
  const consent = await db.consent.findFirst({ where: { id: consentId, studentId: user.id, withdrawnAt: null }, include: { unlock: true, institution: { include: { members: { where: { status: "APPROVED" } } } } } });
  if (!consent) return { ok: false };
  await db.consent.update({ where: { id: consent.id }, data: { withdrawnAt: new Date() } });
  let creditedBack = false;
  if (consent.unlock && Date.now() - consent.unlock.createdAt.getTime() < CREDIT_BACK_HOURS * 3_600_000) {
    try {
      await db.$transaction([
        db.creditLedger.create({ data: { institutionId: consent.institutionId, delta: 1, reason: "CREDIT_BACK", refId: consent.unlock.id, note: "Student withdrew within 48 hours" } }),
        db.unlock.update({ where: { id: consent.unlock.id }, data: { creditedBack: true } }),
      ]);
      creditedBack = true;
    } catch {
      /* already credited back */
    }
  }
  await audit(user.id, "consent.withdrawn", "Consent", consent.id, { creditedBack });
  for (const m of consent.institution.members)
    await notify(m.userId, "consent", "A student withdrew consent", creditedBack ? "Their details are hidden again. Your credit was returned." : "Their details are hidden again.", "/desk/contacts");
  revalidatePath("/me/privacy");
  return { ok: true, creditedBack };
}

export async function rateContact(consentId: string, rating: "HELPFUL" | "PUSHY" | "SPAM") {
  const user = await requireRole("student", "/me/privacy");
  const consent = await db.consent.findFirst({ where: { id: consentId, studentId: user.id }, include: { unlock: true } });
  if (!consent?.unlock) return { ok: false };
  await db.contactRating.upsert({ where: { consentId }, update: { rating }, create: { consentId, rating } });
  await audit(user.id, "contact.rated", "Consent", consentId, { rating });
  revalidatePath("/me/privacy");
  return { ok: true };
}

/** Sends (or re-sends) the approval email. The link itself is never shown to the student. */
export async function resendGuardianLink() {
  const user = await requireRole("student", "/me");
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!sp?.isMinor || !sp.guardianEmail || sp.guardianApprovedAt) redirect("/me");
  if (sp.guardianLinkSentAt && Date.now() - sp.guardianLinkSentAt.getTime() < 10 * 60_000) redirect("/me?guardian=wait");
  const token = randomBytes(18).toString("base64url"); // a fresh link each time; older ones stop working
  await db.studentProfile.update({ where: { userId: user.id }, data: { guardianToken: token } });
  const sent = await sendGuardianLink(user.id, sp.guardianEmail, user.name ?? "Your child", token);
  redirect(`/me?guardian=${sent ? "sent" : "unsent"}`);
}

const GuardianEmail = z.object({ guardianName: z.string().trim().max(80).optional(), guardianEmail: z.string().trim().email("Enter a valid email for your parent or guardian") });

/** A student under 18 adds or corrects their parent's email; a new approval email goes out. */
export async function setGuardianEmail(form: FormData) {
  const user = await requireRole("student", "/me/privacy");
  const parsed = GuardianEmail.safeParse({ guardianName: form.get("guardianName") || undefined, guardianEmail: form.get("guardianEmail") });
  if (!parsed.success) redirect(`/me/privacy?guardianError=${encodeURIComponent(parsed.error.issues[0]?.message ?? "Check the email")}#guardian`);
  const d = parsed.data;
  if (sameEmail(d.guardianEmail, user.email)) redirect(`/me/privacy?guardianError=${encodeURIComponent("Use your parent or guardian's own email, not yours.")}#guardian`);
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!sp?.isMinor || sp.guardianApprovedAt) redirect("/me/privacy");
  const token = randomBytes(18).toString("base64url");
  await db.studentProfile.update({ where: { userId: user.id }, data: { guardianEmail: d.guardianEmail, guardianName: d.guardianName ?? sp.guardianName, guardianToken: token, guardianLinkSentAt: null } });
  await audit(user.id, "guardian.email_set", "StudentProfile", user.id);
  const sent = await sendGuardianLink(user.id, d.guardianEmail, user.name ?? "Your child", token);
  redirect(`/me/privacy?guardian=${sent ? "sent" : "unsent"}#guardian`);
}

const sameEmail = (a: string, b: string | null | undefined) => !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

export async function deleteMyAccount() {
  const user = await requireRole("student", "/me/privacy");
  await audit(user.id, "account.deleted", "User", user.id);
  await db.intentEvent.deleteMany({ where: { userId: user.id } });
  await db.user.delete({ where: { id: user.id } });
  redirect("/?deleted=1");
}

async function sendGuardianLink(userId: string, to: string, studentName: string, token: string) {
  const { sent } = await sendEmail(
    to,
    `${studentName} asked for your approval on Seatwise`,
    `${studentName} has created a Seatwise profile to explore courses, entrance exams and colleges, using official AISHE, NIRF and JoSAA data.\nBecause they are under 18, colleges can find their anonymous profile only if you approve. Contact details are shared only if ${studentName} accepts a college's offer and chooses what to share. The link works for 14 days.`,
    { label: "Review and approve", href: `/guardian/${token}` },
  );
  if (sent) await db.studentProfile.update({ where: { userId }, data: { guardianLinkSentAt: new Date() } });
  await audit(userId, sent ? "guardian.link_sent" : "guardian.link_not_sent", "StudentProfile", userId);
  return sent;
}

const ReportInput = z.object({
  institutionId: z.string().min(1),
  consentId: z.string().optional(),
  offerId: z.string().optional(),
  reason: z.enum(REPORT_REASONS.map((r) => r.key) as [string, ...string[]]),
  details: z.string().trim().max(1000, "Please keep it under 1,000 characters").optional(),
});

/**
 * A student reports a college they have actually dealt with (an offer or a consent).
 * Admins review it; the college only ever gets an anonymous warning.
 */
export async function reportCollege(input: z.input<typeof ReportInput>) {
  const user = await requireRole("student", "/me");
  const parsed = ReportInput.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the form" };
  const d = parsed.data;
  const dealt = await db.offer.count({ where: { studentId: user.id, institutionId: d.institutionId } }) + await db.consent.count({ where: { studentId: user.id, institutionId: d.institutionId } });
  if (!dealt) return { ok: false as const, error: "You can report a college only after it has contacted you through Seatwise." };
  const open = await db.report.count({ where: { studentId: user.id, institutionId: d.institutionId, status: "OPEN" } });
  if (open) return { ok: false as const, error: "You already have an open report about this college. Seatwise is reviewing it." };
  const report = await db.report.create({
    data: { studentId: user.id, institutionId: d.institutionId, consentId: d.consentId ?? null, offerId: d.offerId ?? null, reason: d.reason, details: d.details || null },
  });
  await audit(user.id, "report.created", "Report", report.id, { reason: d.reason }); // not under the college, so it never shows in the college's activity feed
  const admins = await db.user.findMany({ where: { role: "admin" }, select: { id: true } });
  for (const a of admins) await notify(a.id, "report", "New student report", "A student reported a college. Review it in Reports.", "/admin/reports");
  revalidatePath("/me");
  revalidatePath("/me/privacy");
  return { ok: true as const };
}
