"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { audit, notify } from "@/lib/audit";
import { requireInstitution, requireRole } from "@/lib/auth/guards";
import { creditBalance, MAX_ACTIVE_OFFERS_PER_STUDENT, respectScore, WEEKLY_OFFER_CAP } from "@/lib/credits";
import { db } from "@/lib/db";
import { familyOf } from "@/lib/recommend/branches";
import { receiptNo } from "@/lib/student";
import { acceptProbability, utility } from "@/lib/yield";
import { acceptanceModel } from "@/lib/yield-model";

const Claim = z.object({
  aisheCode: z.string().min(3).max(20),
  designation: z.string().min(2).max(80),
  officialEmail: z.string().email(),
  phone: z.string().regex(/^[6-9]\d{9}$/).optional().or(z.literal("")),
});

export async function claimInstitution(form: FormData) {
  const user = await requireRole("institution", "/onboarding/college");
  const parsed = Claim.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) redirect("/onboarding/college?error=1");
  const inst = await db.institution.findUnique({ where: { aisheCode: parsed.data.aisheCode } });
  if (!inst) redirect("/onboarding/college?error=notfound");
  const m = await db.institutionMember.upsert({
    where: { userId_institutionId: { userId: user.id, institutionId: inst.id } },
    update: { designation: parsed.data.designation, officialEmail: parsed.data.officialEmail, phone: parsed.data.phone || null },
    create: { userId: user.id, institutionId: inst.id, designation: parsed.data.designation, officialEmail: parsed.data.officialEmail, phone: parsed.data.phone || null },
  });
  await audit(user.id, "institution.claimed", "InstitutionMember", m.id, { aisheCode: inst.aisheCode });
  const admins = await db.user.findMany({ where: { role: "admin" }, select: { id: true } });
  for (const a of admins) await notify(a.id, "approval", "College claim to review", `${user.name ?? user.email} for ${inst.name}`, "/admin/approvals");
  redirect("/desk");
}

const SendOffers = z.object({
  studentIds: z.array(z.string()).min(1).max(50),
  kind: z.enum(["OFFER", "INVITE"]),
  programmeId: z.string().optional(),
  scholarshipInr: z.coerce.number().int().min(0).max(2_000_000),
  netFeeInr: z.coerce.number().int().min(0).max(5_000_000).optional(),
  message: z.string().min(20, "Write at least a short note (20 characters).").max(1200),
  days: z.coerce.number().int().min(3).max(30),
});

export async function sendOffers(input: z.input<typeof SendOffers>) {
  const { user, institution, approved } = await requireInstitution();
  if (!approved) return { ok: false as const, error: "Your account is waiting for approval." };
  const parsed = SendOffers.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const d = parsed.data;
  if (institution.offersPausedUntil && institution.offersPausedUntil > new Date())
    return { ok: false as const, error: `Offers are paused until ${institution.offersPausedUntil.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} after student complaints. Read the warning on your Overview page.` };
  const respect = await respectScore(institution.id);
  if (respect.paused) return { ok: false as const, error: "Offers are paused: too many students marked recent contacts as pushy or spam. Contact Seatwise support." };
  const weekCount = await db.offer.count({ where: { institutionId: institution.id, createdAt: { gte: new Date(Date.now() - 7 * 86_400_000) } } });
  if (weekCount + d.studentIds.length > WEEKLY_OFFER_CAP) return { ok: false as const, error: `Weekly limit: ${WEEKLY_OFFER_CAP} offers per 7 days (${weekCount} used). This keeps students' wallets useful.` };

  const programme = d.programmeId ? await db.programme.findFirst({ where: { id: d.programmeId, institutionId: institution.id } }) : null;
  const closing = programme
    ? await db.forecast.findFirst({ where: { programmeId: programme.id, seatType: "OPEN", gender: "Neutral" }, select: { lastClosing: true } })
    : null;
  const students = await db.studentProfile.findMany({
    where: { userId: { in: d.studentIds }, discoverable: true, user: institution.isDemo ? { OR: [{ isDemo: true }, { demoGuest: true }] } : { isDemo: false }, OR: [{ isMinor: false }, { guardianApprovedAt: { not: null } }] },
    include: {
      offers: { where: { status: { in: ["SENT", "SEEN"] }, expiresAt: { gt: new Date() } }, include: { institution: { select: { josaaType: true, state: true } }, programme: { select: { branch: true } } } },
    },
  });
  const { model } = await acceptanceModel(institution.isDemo);
  let sent = 0;
  const skipped: string[] = [];
  for (const s of students) {
    if (s.offers.length >= MAX_ACTIVE_OFFERS_PER_STUDENT) { skipped.push("wallet full"); continue; }
    if (s.offers.some((o) => o.institutionId === institution.id)) { skipped.push("already has your offer"); continue; }
    const feats = (o: { josaaType: string | null; state: string; branch?: string | null; scholarship: number; fee: number | null }) => ({
      institutionType: o.josaaType, branchMatch: !!o.branch && s.branches.includes(familyOf(o.branch)), homeState: o.state === s.homeState,
      scholarshipInr: o.scholarship, netFeeInr: o.fee, budgetInr: s.budgetInr, rank: s.jeeMainRank, closingRank: closing?.lastClosing ?? null,
    });
    const p = model
      ? acceptProbability(
          model,
          feats({ josaaType: institution.josaaType, state: institution.state, branch: programme?.branch, scholarship: d.scholarshipInr, fee: d.netFeeInr ?? programme?.annualFeeInr ?? null }),
          s.offers.map((o) => utility(model, feats({ josaaType: o.institution.josaaType, state: o.institution.state, branch: o.programme?.branch, scholarship: o.scholarshipInr, fee: o.netFeeInr }))),
        )
      : null;
    await db.offer.create({
      data: {
        institutionId: institution.id, studentId: s.userId, programmeId: programme?.id ?? null, kind: d.kind, message: d.message, scholarshipInr: d.scholarshipInr,
        netFeeInr: d.netFeeInr ?? programme?.annualFeeInr ?? null, expiresAt: new Date(Date.now() + d.days * 86_400_000), predictedAccept: p == null ? null : Math.round(p * 1000) / 1000, createdById: user.id,
      },
    });
    await notify(s.userId, "offer", d.kind === "OFFER" ? `${institution.name} sent you an offer` : `${institution.name} would like to know more about you`, programme ? programme.branch : d.message.slice(0, 100), `/me#offers`);
    sent++;
  }
  await audit(user.id, "offer.sent", "Institution", institution.id, { sent, requested: d.studentIds.length, kind: d.kind });
  revalidatePath("/desk/offers");
  return { ok: true as const, sent, skipped: skipped.length, reasons: [...new Set(skipped)] };
}

export async function withdrawOffer(offerId: string) {
  const { user, institution } = await requireInstitution();
  await db.offer.updateMany({ where: { id: offerId, institutionId: institution.id, status: { in: ["SENT", "SEEN"] } }, data: { status: "WITHDRAWN" } });
  await audit(user.id, "offer.withdrawn", "Offer", offerId);
  revalidatePath("/desk/offers");
}

/**
 * The paid step. Each unlock spends one Connect Credit, under either an accepted offer's consent or an
 * open-profile student's standing consent. An advisory lock per institution serialises spending, and the
 * ledger's unique (reason, refId) makes a double click harmless.
 */
export async function unlockContacts(input: { consentIds?: string[]; openStudentIds?: string[] }) {
  const { user, institution, approved } = await requireInstitution();
  if (!approved) return { ok: false as const, error: "Your account is waiting for approval." };
  const consentIds = (input.consentIds ?? []).slice(0, 100);
  const openIds = (input.openStudentIds ?? []).slice(0, 100);

  // Open-profile students: create the consent first, using the fields they pre-approved.
  const open = openIds.length
    ? await db.studentProfile.findMany({ where: { userId: { in: openIds }, discoverable: true, autoShare: true, user: institution.isDemo ? { OR: [{ isDemo: true }, { demoGuest: true }] } : { isDemo: false }, OR: [{ isMinor: false }, { guardianApprovedAt: { not: null } }] } })
    : [];
  for (const s of open) {
    const existing = await db.consent.findFirst({ where: { studentId: s.userId, institutionId: institution.id, via: "OPEN_PROFILE", withdrawnAt: null } });
    if (existing) consentIds.push(existing.id);
    else {
      const c = await db.consent.upsert({
        where: { studentId_institutionId_via: { studentId: s.userId, institutionId: institution.id, via: "OPEN_PROFILE" } },
        update: { withdrawnAt: null, fieldsShared: s.shareFields, expiresAt: new Date(Date.now() + 30 * 86_400_000) },
        create: { receiptNo: receiptNo(), studentId: s.userId, institutionId: institution.id, via: "OPEN_PROFILE", fieldsShared: s.shareFields, expiresAt: new Date(Date.now() + 30 * 86_400_000) },
      });
      consentIds.push(c.id);
    }
  }
  const consents = await db.consent.findMany({ where: { id: { in: consentIds }, institutionId: institution.id, withdrawnAt: null, expiresAt: { gt: new Date() }, unlock: null } });
  if (!consents.length) return { ok: false as const, error: "Nothing to unlock: these students are already unlocked or no longer sharing." };

  const result = await db.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${institution.id}))`;
    const agg = await tx.creditLedger.aggregate({ where: { institutionId: institution.id }, _sum: { delta: true } });
    const balance = agg._sum.delta ?? 0;
    if (balance < consents.length) return { ok: false as const, error: `You need ${consents.length} credits and have ${balance}. Buy a pack to continue.`, needCredits: true };
    for (const c of consents) {
      const u = await tx.unlock.create({ data: { consentId: c.id, institutionId: institution.id, studentId: c.studentId, unlockedById: user.id } });
      await tx.creditLedger.create({ data: { institutionId: institution.id, delta: -1, reason: "UNLOCK", refId: c.id, note: `Unlock ${u.id}`, createdById: user.id } });
    }
    return { ok: true as const, unlocked: consents.length };
  });
  if (result.ok) {
    for (const c of consents) {
      await notify(
        c.studentId, "unlock", `${institution.name} opened your contact details`,
        `They can now see: ${c.fieldsShared.join(", ")}. Expect a call or email from their admissions team. You can withdraw at any time.`, "/me/privacy#contacts",
      );
    }
    await audit(user.id, "contact.unlocked", "Institution", institution.id, { count: consents.length, consentIds: consents.map((c) => c.id) });
  }
  revalidatePath("/desk", "layout");
  return result;
}

const ProgrammeForm = z.object({
  id: z.string().optional(),
  branch: z.string().min(2).max(120),
  seats: z.coerce.number().int().min(0).max(5000).optional(),
  annualFeeInr: z.coerce.number().int().min(0).max(5_000_000).optional(),
  scholarshipNote: z.string().max(300).optional(),
});

export async function saveProgramme(form: FormData) {
  const { user, institution, approved } = await requireInstitution();
  if (!approved) redirect("/desk/programmes?error=approval");
  const parsed = ProgrammeForm.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => v !== "")));
  if (!parsed.success) redirect("/desk/programmes?error=1");
  const d = parsed.data;
  const data = { seats: d.seats ?? null, annualFeeInr: d.annualFeeInr ?? null, scholarshipNote: d.scholarshipNote ?? null, updatedByInstAt: new Date() };
  if (d.id) await db.programme.updateMany({ where: { id: d.id, institutionId: institution.id }, data });
  else await db.programme.create({ data: { id: `ip_${Date.now().toString(36)}`, institutionId: institution.id, name: d.branch, branch: d.branch, source: "institution", ...data } });
  await audit(user.id, "programme.saved", "Institution", institution.id, { branch: d.branch });
  revalidatePath("/desk/programmes");
  redirect("/desk/programmes?saved=1");
}

export async function creditsSnapshot() {
  const { institution } = await requireInstitution();
  return { balance: await creditBalance(institution.id) };
}

/** A college member confirms they have read an anonymous warning from Seatwise. */
export async function acknowledgeWarning(warningId: string) {
  const { user, institution } = await requireInstitution();
  const w = await db.collegeWarning.findFirst({ where: { id: warningId, institutionId: institution.id } });
  if (!w) return { ok: false as const };
  await db.collegeWarning.update({ where: { id: w.id }, data: { acknowledgedAt: new Date() } });
  await audit(user.id, "warning.acknowledged", "CollegeWarning", w.id);
  revalidatePath("/desk", "layout");
  return { ok: true as const };
}
