import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/ui/bits";
import { Chat } from "@/components/ui/chat";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { titleCase } from "@/lib/utils";

export default async function Thread({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireRole("student", `/me/contacts/${id}`);
  const c = await db.consent.findFirst({ where: { id, studentId: user.id }, include: { institution: true, unlock: true, messages: { orderBy: { createdAt: "asc" } } } });
  if (!c?.unlock) notFound();
  await db.message.updateMany({ where: { consentId: id, fromRole: "institution", readAt: null }, data: { readAt: new Date() } });
  const closed = c.withdrawnAt ? "You withdrew consent, so this conversation is closed." : c.expiresAt < new Date() ? "This consent has expired." : undefined;
  return (
    <div className="max-w-3xl">
      <PageHeader eyebrow={<Link href="/me/contacts" className="hover:underline">Who has my details</Link>} title={titleCase(c.institution.name)} description="Messages stay on Seatwise. Never share passwords, OTPs or payment details here." />
      <Chat consentId={c.id} me="student" closed={closed} messages={c.messages.map((m) => ({ id: m.id, fromRole: m.fromRole, body: m.body, createdAt: m.createdAt.toISOString() }))} />
    </div>
  );
}
