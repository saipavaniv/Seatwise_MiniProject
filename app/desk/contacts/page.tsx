import { createHash } from "node:crypto";
import Link from "next/link";

import { UnlockButton } from "@/components/desk/desk-buttons";
import { Empty, PageHeader, Panel, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireInstitution } from "@/lib/auth/guards";
import { creditBalance } from "@/lib/credits";
import { db } from "@/lib/db";
import { decryptField } from "@/lib/field-crypto";
import { fmtDate, fmtDateTime } from "@/lib/utils";

const code = (id: string) => "SW-" + createHash("sha256").update(id).digest("hex").slice(0, 6).toUpperCase();

export default async function DeskContacts() {
  const { institution } = await requireInstitution("/desk/contacts");
  const now = new Date();
  const [consents, balance] = await Promise.all([
    db.consent.findMany({
      where: { institutionId: institution.id },
      orderBy: { createdAt: "desc" },
      include: {
        unlock: true, rating: true, offer: { select: { programme: { select: { branch: true } } } }, _count: { select: { messages: true } },
        student: { select: { phone: true, city: true, homeState: true, jeeMainRank: true, categoryRank: true, jeeAdvancedRank: true, category: true, class12Percent: true, user: { select: { name: true, email: true } } } },
      },
    }),
    creditBalance(institution.id),
  ]);
  const waiting = consents.filter((c) => !c.unlock && !c.withdrawnAt && c.expiresAt > now);
  const opened = consents.filter((c) => c.unlock);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Contacts" title="Students who said yes" description="Opening a student's details costs one Connect Credit. Only the fields the student chose are shown, and only while their consent is active." />
      <Panel title={`Waiting for you · ${waiting.length}`} action={waiting.length ? <UnlockButton consentIds={waiting.map((c) => c.id)} label={`Open all ${waiting.length} · ${waiting.length} credits`} /> : <span className="text-xs text-muted">Balance {balance}</span>} pad={false}>
        {waiting.length === 0 ? <p className="px-4 py-6 text-sm text-muted">No accepted offers are waiting.</p> : (
          <Table>
            <thead><tr><Th>Student</Th><Th>Accepted for</Th><Th>Will share</Th><Th>Consent until</Th><Th /></tr></thead>
            <tbody>
              {waiting.map((c) => (
                <tr key={c.id}>
                  <Td className="font-mono text-xs">{code(c.studentId)}</Td>
                  <Td>{c.offer?.programme?.branch ?? (c.via === "OPEN_PROFILE" ? "Open profile" : "—")}</Td>
                  <Td className="text-xs">{c.fieldsShared.join(", ")}</Td>
                  <Td className="text-xs text-muted">{fmtDate(c.expiresAt)}</Td>
                  <Td className="text-right"><UnlockButton consentIds={[c.id]} label="Open · 1 credit" /></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>

      {opened.length === 0 && waiting.length === 0 ? <Empty title="No contacts yet">When a student accepts your offer, they appear here.</Empty> : null}
      {opened.length ? (
        <Panel title={`Opened · ${opened.length}`} pad={false}>
          <Table>
            <thead><tr><Th>Student</Th><Th>Contact</Th><Th>Academic</Th><Th>Opened</Th><Th>Student&apos;s rating</Th><Th /></tr></thead>
            <tbody>
              {opened.map((c) => {
                const live = !c.withdrawnAt && c.expiresAt > now;
                const f = new Set(c.fieldsShared);
                const s = c.student;
                return (
                  <tr key={c.id}>
                    <Td>
                      {live && f.has("name") ? <div className="font-medium">{s.user.name}</div> : <div className="font-mono text-xs">{code(c.studentId)}</div>}
                      {!live ? <Tag>{c.withdrawnAt ? "Withdrawn" : "Expired"}</Tag> : null}
                    </Td>
                    <Td className="text-xs leading-relaxed">
                      {live ? (
                        <>
                          {f.has("phone") && s.phone ? <div className="num">{decryptField(s.phone, c.studentId)}</div> : null}
                          {f.has("email") ? <div>{s.user.email}</div> : null}
                          {f.has("city") ? <div className="text-muted">{[s.city, s.homeState].filter(Boolean).join(", ")}</div> : null}
                        </>
                      ) : <span className="text-subtle">Hidden</span>}
                    </Td>
                    <Td className="num text-xs leading-relaxed">
                      {live && f.has("marks") ? (
                        <>
                          {s.jeeMainRank ? <div>CRL {s.jeeMainRank.toLocaleString("en-IN")}</div> : null}
                          {s.categoryRank ? <div>{s.category} rank {s.categoryRank.toLocaleString("en-IN")}</div> : null}
                          {s.class12Percent ? <div>Class 12: {s.class12Percent}%</div> : null}
                        </>
                      ) : <span className="text-subtle">Not shared</span>}
                    </Td>
                    <Td className="text-xs text-muted">{fmtDateTime(c.unlock!.createdAt)}{c.unlock!.creditedBack ? <div><Tag tone="info">credit returned</Tag></div> : null}</Td>
                    <Td>{c.rating ? <Tag tone={c.rating.rating === "HELPFUL" ? "safe" : "danger"}>{c.rating.rating.toLowerCase()}</Tag> : <span className="text-xs text-subtle">—</span>}</Td>
                    <Td className="text-right">{live ? <Link href={`/desk/contacts/${c.id}`} className="link text-sm">Messages{c._count.messages ? ` (${c._count.messages})` : ""}</Link> : null}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Panel>
      ) : null}
      <p className="text-xs text-muted">When you call, say you are calling from {institution.name} about the student&apos;s Seatwise offer. Students rate every contact; a Respect Score under 60% pauses new offers.</p>
    </div>
  );
}
