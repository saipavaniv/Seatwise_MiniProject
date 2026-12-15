"use server";

import { redirect } from "next/navigation";

import { audit, notify } from "@/lib/audit";
import { optionalUser } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { profileForGuardianToken } from "@/lib/guardian";

export async function guardianDecision(token: string, form: FormData) {
  const sp = await profileForGuardianToken(token);
  if (!sp) redirect("/guardian/invalid");
  // The student cannot approve themselves, even if they get hold of the link.
  const viewer = await optionalUser();
  if (viewer?.id === sp.userId) redirect(`/guardian/${token}?self=1`);
  const approve = form.get("decision") === "approve";
  const name = String(form.get("parentName") ?? "").trim().slice(0, 80);
  if (approve && (name.length < 3 || form.get("confirm") !== "on")) redirect(`/guardian/${token}?missing=1`);
  await db.studentProfile.update({
    where: { userId: sp.userId },
    data: approve ? { guardianApprovedAt: new Date(), guardianName: name, guardianToken: null } : { guardianToken: null, discoverable: false, autoShare: false },
  });
  await audit(null, approve ? "guardian.approved" : "guardian.declined", "StudentProfile", sp.userId, approve ? { approvedBy: name } : undefined);
  await notify(sp.userId, "guardian", approve ? `${name} approved` : "Your guardian did not approve", approve ? "Colleges can now find your anonymous profile." : "Your profile stays hidden from colleges.", "/me");
  redirect(`/guardian/done?approved=${approve ? 1 : 0}`);
}
