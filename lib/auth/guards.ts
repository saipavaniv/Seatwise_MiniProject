import "server-only";

import { redirect } from "next/navigation";

import { db } from "@/lib/db";
import type { Role } from "@/lib/generated/prisma/enums";

import { auth } from "./index";

/** Authoritative checks against the database session. Server actions use the id returned here, never one from the client. */
export async function requireUser(next = "/") {
  const session = await auth();
  if (!session?.user?.id) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return session.user;
}

export async function optionalUser() {
  const session = await auth();
  return session?.user ?? null;
}

export async function requireRole(role: Role, next = "/") {
  const user = await requireUser(next);
  if (user.role !== role) {
    if (!user.role) redirect("/onboarding");
    redirect(homeFor(user.role));
  }
  return user;
}

export function homeFor(role: Role | null) {
  return role === "admin" ? "/admin" : role === "institution" ? "/desk" : role === "student" ? "/me" : "/onboarding";
}

/** The institution this user acts for, if an admin has approved their membership. */
export async function requireInstitution(next = "/desk") {
  const user = await requireRole("institution", next);
  const member = await db.institutionMember.findFirst({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    include: { institution: true },
  });
  if (!member) redirect("/onboarding/college");
  return { user, member, approved: member.status === "APPROVED", institution: member.institution };
}
