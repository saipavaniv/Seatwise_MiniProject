import { PageHeader, Panel, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { maskEmail } from "@/lib/privacy";
import { fmtDateTime, fmtInr, fmtPct, titleCase } from "@/lib/utils";

export default async function Marketplace() {
  await requireRole("admin", "/admin/marketplace");
  const [offers, consents, byInst] = await Promise.all([
    db.offer.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { institution: { select: { name: true } }, student: { select: { user: { select: { email: true } } } }, programme: { select: { branch: true } } } }),
    db.consent.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { institution: { select: { name: true } }, unlock: true, rating: true, student: { select: { user: { select: { email: true } } } } } }),
    db.offer.groupBy({ by: ["institutionId"], _count: true, _avg: { predictedAccept: true } }),
  ]);
  const names = new Map((await db.institution.findMany({ where: { id: { in: byInst.map((b) => b.institutionId) } }, select: { id: true, name: true } })).map((i) => [i.id, i.name]));
  const acc = await db.offer.groupBy({ by: ["institutionId"], where: { status: "ACCEPTED" }, _count: true });
  const accBy = new Map(acc.map((a) => [a.institutionId, a._count]));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Offers and consents" title="Marketplace activity" description="Offers, the consents students gave, and which were opened. Use it to spot colleges that over-send or get poor ratings." />
      <Panel title="By college" pad={false}>
        <Table>
          <thead><tr><Th>College</Th><Th className="text-right">Offers</Th><Th className="text-right">Accepted</Th><Th className="text-right">Predicted avg</Th></tr></thead>
          <tbody>{byInst.map((b) => <tr key={b.institutionId}><Td>{titleCase(names.get(b.institutionId) ?? "")}</Td><Td className="num text-right">{b._count}</Td><Td className="num text-right">{accBy.get(b.institutionId) ?? 0} ({fmtPct((accBy.get(b.institutionId) ?? 0) / b._count)})</Td><Td className="num text-right">{b._avg.predictedAccept == null ? "—" : fmtPct(b._avg.predictedAccept)}</Td></tr>)}</tbody>
        </Table>
      </Panel>
      <Panel title="Latest consents" pad={false}>
        <Table>
          <thead><tr><Th>Receipt</Th><Th>Student</Th><Th>College</Th><Th>Via</Th><Th>Fields</Th><Th>Opened</Th><Th>Rating</Th></tr></thead>
          <tbody>{consents.map((c) => <tr key={c.id}><Td className="font-mono text-xs">{c.receiptNo}</Td><Td className="text-xs">{maskEmail(c.student.user.email)}</Td><Td>{titleCase(c.institution.name)}</Td><Td className="text-xs">{c.via.replace("_", " ").toLowerCase()}</Td><Td className="text-xs">{c.fieldsShared.join(", ")}</Td><Td className="text-xs">{c.unlock ? fmtDateTime(c.unlock.createdAt) : c.withdrawnAt ? <Tag>withdrawn</Tag> : "—"}</Td><Td>{c.rating ? <Tag tone={c.rating.rating === "HELPFUL" ? "safe" : "danger"}>{c.rating.rating.toLowerCase()}</Tag> : "—"}</Td></tr>)}</tbody>
        </Table>
      </Panel>
      <Panel title="Latest offers" pad={false}>
        <Table>
          <thead><tr><Th>When</Th><Th>College</Th><Th>Student</Th><Th>Programme</Th><Th className="text-right">Scholarship</Th><Th>Status</Th></tr></thead>
          <tbody>{offers.map((o) => <tr key={o.id}><Td className="text-xs text-muted">{fmtDateTime(o.createdAt)}</Td><Td>{titleCase(o.institution.name)}</Td><Td className="text-xs">{maskEmail(o.student.user.email)}</Td><Td>{o.programme?.branch ?? "—"}</Td><Td className="num text-right">{fmtInr(o.scholarshipInr)}</Td><Td><Tag>{o.status.toLowerCase()}</Tag></Td></tr>)}</tbody>
        </Table>
      </Panel>
    </div>
  );
}
