import Link from "next/link";

import { RateContact, WithdrawButton } from "@/components/student/contact-actions";
import { ReportCollege } from "@/components/student/report-college";
import { Empty, Tag } from "@/components/ui/bits";
import { CREDIT_BACK_HOURS } from "@/lib/credits";
import { db } from "@/lib/db";
import { SHARE_FIELDS } from "@/lib/student";
import { fmtDate, fmtDateTime, titleCase } from "@/lib/utils";

const label = (k: string) => SHARE_FIELDS.find((f) => f.key === k)?.label.toLowerCase() ?? k;

/** Every consent a student gave, with withdraw and rating controls. */
export async function ContactsList({ userId }: { userId: string }) {
  const consents = await db.consent.findMany({
    where: { studentId: userId },
    orderBy: { createdAt: "desc" },
    include: { institution: { select: { name: true, slug: true, state: true } }, unlock: true, rating: true, offer: { select: { programme: { select: { branch: true } } } }, _count: { select: { messages: true } } },
  });
  const now = new Date();
  return (
    <div>
      {consents.length === 0 ? (
        <Empty title="No college has your details">When you accept an offer, it appears here with exactly what you shared.</Empty>
      ) : (
        <ul className="space-y-3">
          {consents.map((c) => {
            const active = !c.withdrawnAt && c.expiresAt > now;
            const recent = !!c.unlock && now.getTime() - c.unlock.createdAt.getTime() < CREDIT_BACK_HOURS * 3_600_000;
            return (
              <li key={c.id} className="rounded-lg border border-rule bg-paper">
                <div className="flex flex-wrap items-start justify-between gap-3 px-4 py-3">
                  <div>
                    <div className="font-semibold"><Link href={`/colleges/${c.institution.slug}`} className="hover:underline">{titleCase(c.institution.name)}</Link></div>
                    <div className="text-xs text-muted">{c.via === "OPEN_PROFILE" ? "Through your open profile setting" : `Accepted offer${c.offer?.programme ? ` for ${c.offer.programme.branch}` : ""}`} · receipt <span className="font-mono">{c.receiptNo}</span></div>
                  </div>
                  <div>
                    {c.withdrawnAt ? <Tag>Withdrawn {fmtDate(c.withdrawnAt)}</Tag> : c.expiresAt <= now ? <Tag>Expired</Tag> : c.unlock ? <Tag tone="accent">Opened {fmtDateTime(c.unlock.createdAt)}</Tag> : <Tag tone="info">Not opened yet</Tag>}
                  </div>
                </div>
                <div className="border-t border-rule px-4 py-3 text-sm text-ink-2">
                  {c.unlock ? (
                    <>
                      <strong>{titleCase(c.institution.name)}</strong> can see your {c.fieldsShared.map(label).join(", ")} until {fmtDate(c.expiresAt)}. Expect a call or email from their admissions team; they must identify themselves as calling from {titleCase(c.institution.name)} through Seatwise.
                    </>
                  ) : (
                    <>Shared when they open it: {c.fieldsShared.map(label).join(", ")}. Valid until {fmtDate(c.expiresAt)}.</>
                  )}
                </div>
                {active || c.unlock ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-rule bg-wash px-4 py-2.5">
                    <div className="flex items-center gap-3">
                      {c.unlock && active ? <Link href={`/me/contacts/${c.id}`} className="h-8 rounded-md bg-brand px-3 text-[13px] leading-8 text-white">Messages{c._count.messages ? ` (${c._count.messages})` : ""}</Link> : null}
                      {c.unlock ? <RateContact id={c.id} current={c.rating?.rating ?? null} /> : null}
                      <ReportCollege institutionId={c.institutionId} consentId={c.id} collegeName={titleCase(c.institution.name)} />
                    </div>
                    {active ? <WithdrawButton id={c.id} unlockedRecently={recent} /> : null}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
