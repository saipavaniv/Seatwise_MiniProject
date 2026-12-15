import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { db } from "@/lib/db";
import type { Role } from "@/lib/generated/prisma/enums";

import { auth } from "./index";

/**
 * One session lookup per request: the layout and the page both ask "who is this?", and React's
 * cache() makes the second ask free. On a remote database this saves two round trips per page.
 */
const currentSession = cache(() => auth());
const membershipFor = cache((userId: string) =>
  db.institutionMember.findFirst({ where: { userId }, orderBy: { createdAt: "desc" }, include: { institution: true } }),
);

/** Authoritative checks against the database session. Server actions use the id returned here, never one from the client. */
export async function requireUser(next = "/") {
  const session = await currentSession();
  if (!session?.user?.id) redirect(`/signin?next=${encodeURIComponent(next)}`);
  return session.user;
}

export async function optionalUser() {
  const session = await currentSession();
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
  const member = await membershipFor(user.id);
  if (!member) redirect("/onboarding/college");
  return { user, member, approved: member.status === "APPROVED", institution: member.institution };
}
