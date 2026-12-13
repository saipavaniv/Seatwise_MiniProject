"use server";

import { redirect } from "next/navigation";

import { audit, notify } from "@/lib/audit";
import { db } from "@/lib/db";

export async function guardianDecision(token: string, approve: boolean) {
  const sp = await db.studentProfile.findUnique({ where: { guardianToken: token } });
  if (!sp) redirect("/guardian/invalid");
  await db.studentProfile.update({
    where: { userId: sp.userId },
    data: approve ? { guardianApprovedAt: new Date(), guardianToken: null } : { guardianToken: null, discoverable: false, autoShare: false },
  });
  await audit(null, approve ? "guardian.approved" : "guardian.declined", "StudentProfile", sp.userId, { guardianEmail: sp.guardianEmail });
  await notify(sp.userId, "guardian", approve ? "Your guardian approved" : "Your guardian did not approve", approve ? "Colleges can now find your anonymous profile." : "Your profile stays hidden from colleges.", "/me");
  redirect(`/guardian/done?approved=${approve ? 1 : 0}`);
}
