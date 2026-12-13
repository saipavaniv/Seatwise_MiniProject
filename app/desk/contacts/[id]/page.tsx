import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/bits";
import { Chat } from "@/components/ui/chat";
import { requireInstitution } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export default async function DeskThread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { institution } = await requireInstitution(`/desk/contacts/${id}`);
  const c = await db.consent.findFirst({ where: { id, institutionId: institution.id }, include: { unlock: true, messages: { orderBy: { createdAt: "asc" } }, student: { select: { user: { select: { name: true } } } } } });
  if (!c?.unlock) notFound();
  await db.message.updateMany({ where: { consentId: id, fromRole: "student", readAt: null }, data: { readAt: new Date() } });
  const live = !c.withdrawnAt && c.expiresAt > new Date();
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={<Link href="/desk/contacts" className="hover:underline">Contacts</Link>} title={live && c.fieldsShared.includes("name") ? (c.student.user.name ?? "Student") : "Student"} description="Keep it useful: answer questions, share documents students need, and confirm deadlines." />
      <Chat consentId={c.id} me="institution" closed={live ? undefined : "The student's consent ended. You can no longer message them."} messages={c.messages.map((m) => ({ id: m.id, fromRole: m.fromRole, body: m.body, createdAt: m.createdAt.toISOString() }))} />
    </div>
  );
}
