import { createHash } from "node:crypto";

import { ReportDecision } from "@/components/admin/admin-buttons";
import { Empty, PageHeader, Panel, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { reportReasonLabel } from "@/lib/privacy";
import { fmtDate, fmtDateTime, titleCase } from "@/lib/utils";

const code = (id: string) => "SW-" + createHash("sha256").update(id).digest("hex").slice(0, 6).toUpperCase();

export default async function AdminReports() {
  await requireRole("admin", "/admin/reports");
  const [open, warnings] = await Promise.all([
    db.report.findMany({ where: { status: "OPEN" }, orderBy: { createdAt: "asc" }, include: { institution: { select: { id: true, name: true, offersPausedUntil: true } } } }),
    db.collegeWarning.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { institution: { select: { name: true } } } }),
  ]);
  const byCollege = new Map<string, typeof open>();
  for (const r of open) byCollege.set(r.institutionId, [...(byCollege.get(r.institutionId) ?? []), r]);
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Reports"
        title="Student reports about colleges"
        description="Students report colleges they dealt with through Seatwise. You see the reason and what they wrote, with an anonymous student code. The college only ever sees an anonymous warning with your message."
      />
      {byCollege.size === 0 ? <Empty title="No open reports">New student reports appear here.</Empty> : null}
      {[...byCollege.values()].map((rs) => {
        const inst = rs[0]!.institution;
        const top = [...new Set(rs.map((r) => r.reason))];
        return (
          <Panel key={inst.id} title={<span>{titleCase(inst.name)} · {rs.length} open {rs.length === 1 ? "report" : "reports"}</span>} action={inst.offersPausedUntil && inst.offersPausedUntil > new Date() ? <Tag tone="danger">Offers paused until {fmtDate(inst.offersPausedUntil)}</Tag> : null}>
            <ul className="mb-4 space-y-3">
              {rs.map((r) => (
                <li key={r.id} className="rounded-md border border-rule p-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2"><Tag tone="danger">{reportReasonLabel(r.reason)}</Tag><span className="font-mono text-xs text-muted">{code(r.studentId)}</span><span className="text-xs text-muted">{fmtDateTime(r.createdAt)}</span></div>
                  {r.details ? <p className="mt-2 whitespace-pre-line text-ink-2">{r.details}</p> : <p className="mt-2 text-muted">No details given.</p>}
                </li>
              ))}
            </ul>
            <ReportDecision institutionId={inst.id} collegeName={titleCase(inst.name)} reasonLabel={reportReasonLabel(top[0]!)} />
          </Panel>
        );
      })}
      <Panel title="Warnings sent" pad={false}>
        {warnings.length === 0 ? <p className="px-4 py-5 text-sm text-muted">None yet.</p> : (
          <Table>
            <thead><tr><Th>When</Th><Th>College</Th><Th>Reason</Th><Th className="text-right">Reports</Th><Th>Paused until</Th><Th>Seen by college</Th></tr></thead>
            <tbody>{warnings.map((w) => <tr key={w.id}><Td className="text-xs text-muted">{fmtDateTime(w.createdAt)}</Td><Td>{titleCase(w.institution.name)}</Td><Td className="text-xs">{reportReasonLabel(w.reason)}</Td><Td className="num text-right">{w.reportCount}</Td><Td className="text-xs">{w.pausedUntil ? fmtDate(w.pausedUntil) : "—"}</Td><Td className="text-xs">{w.acknowledgedAt ? fmtDateTime(w.acknowledgedAt) : <span className="text-muted">not yet</span>}</Td></tr>)}</tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
