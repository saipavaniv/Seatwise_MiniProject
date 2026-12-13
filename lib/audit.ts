import "server-only";

import { db } from "@/lib/db";
import { sendEmail } from "@/lib/email";
import type { Prisma } from "@/lib/generated/prisma/client";

export function audit(actorId: string | null, action: string, entity: string, entityId?: string | null, meta?: Prisma.InputJsonValue) {
  return db.auditLog.create({ data: { actorId, action, entity, entityId: entityId ?? null, meta } });
}

/** Kinds that also go out by email: things a person should not miss. */
const EMAIL_KINDS = new Set(["offer", "unlock", "consent", "approval", "guardian"]);

/** In-app notification, plus an email for the important kinds. */
export async function notify(userId: string, kind: string, title: string, body: string, href?: string) {
  const n = await db.notification.create({ data: { userId, kind, title, body, href } });
  if (EMAIL_KINDS.has(kind)) {
    const u = await db.user.findUnique({ where: { id: userId }, select: { email: true } });
    if (u?.email) await sendEmail(u.email, title, body, href ? { label: "Open Seatwise", href } : undefined).catch(() => null);
  }
  return n;
}
