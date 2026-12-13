import Link from "next/link";

import { DecideButtons } from "@/components/admin/admin-buttons";
import { Empty, PageHeader, Panel, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { fmtDateTime, titleCase } from "@/lib/utils";

const domainOf = (s: string | null) => (s ?? "").toLowerCase().replace(/^https?:\/\//, "").replace(/^www\./, "").split("/")[0] ?? "";

export default async function Approvals() {
  await requireRole("admin", "/admin/approvals");
  const [pending, decided] = await Promise.all([
    db.institutionMember.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { institution: true, user: { select: { name: true, email: true } } } }),
    db.institutionMember.findMany({ where: { status: { not: "PENDING" } }, orderBy: { decidedAt: "desc" }, take: 30, include: { institution: { select: { name: true } }, user: { select: { email: true } } } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="College approvals" title="Who may act for a college" description="Check the AISHE record, the official email's domain against the institution's website, and the designation. Approve only when they line up." />
      {pending.length === 0 ? <Empty title="Nothing waiting">New claims appear here.</Empty> : (
        <div className="space-y-3">
          {pending.map((m) => {
            const emailDomain = m.officialEmail.split("@")[1]?.toLowerCase() ?? "";
            const site = domainOf(m.institution.website);
            const match = !!site && (emailDomain === site || site.endsWith(emailDomain) || emailDomain.endsWith(site.split(".").slice(-2).join(".")));
            return (
              <Panel key={m.id} title={<Link href={`/colleges/${m.institution.slug}`} className="hover:underline">{titleCase(m.institution.name)}</Link>} action={<span className="font-mono text-xs text-subtle">{m.institution.aisheCode}</span>}>
                <div className="grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm md:grid-cols-3">
                    <div><dt className="text-xs text-muted">Person</dt><dd>{m.user.name ?? "—"} · {m.designation}</dd></div>
                    <div><dt className="text-xs text-muted">Official email</dt><dd>{m.officialEmail} {!site ? <Tag>no website on record: check manually</Tag> : match ? <Tag tone="safe">domain matches website</Tag> : <Tag tone="danger">domain differs</Tag>}</dd></div>
                    <div><dt className="text-xs text-muted">Website (AISHE)</dt><dd>{site || "—"}</dd></div>
                    <div><dt className="text-xs text-muted">Signed in as</dt><dd>{m.user.email}</dd></div>
                    <div><dt className="text-xs text-muted">Location</dt><dd>{m.institution.state}</dd></div>
                    <div><dt className="text-xs text-muted">Requested</dt><dd>{fmtDateTime(m.createdAt)}</dd></div>
                  </dl>
                  <DecideButtons id={m.id} />
                </div>
              </Panel>
            );
          })}
        </div>
      )}
      {decided.length ? (
        <Panel title="Recent decisions" pad={false}>
          <Table>
            <thead><tr><Th>College</Th><Th>Person</Th><Th>Decision</Th><Th>When</Th></tr></thead>
            <tbody>{decided.map((m) => <tr key={m.id}><Td>{titleCase(m.institution.name)}</Td><Td>{m.user.email}</Td><Td><Tag tone={m.status === "APPROVED" ? "safe" : "danger"}>{m.status.toLowerCase()}</Tag></Td><Td className="text-xs text-muted">{fmtDateTime(m.decidedAt)}</Td></tr>)}</tbody>
          </Table>
        </Panel>
      ) : null}
    </div>
  );
}
