import { CheckRecordButton } from "@/components/admin/admin-buttons";
import { PageHeader, Panel, Prov, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { maskEmail } from "@/lib/privacy";
import { fmtDate, fmtInt } from "@/lib/utils";

export default async function AdminStudents() {
  await requireRole("admin", "/admin/students");
  const [toCheck, students] = await Promise.all([
    db.studentRecord.findMany({ where: { status: "UPLOADED", fileName: { not: null } }, orderBy: { createdAt: "asc" }, take: 50, omit: { fileData: true }, include: { student: { select: { user: { select: { name: true, email: true } } } } } }),
    db.studentProfile.findMany({ orderBy: { createdAt: "desc" }, take: 100, include: { user: { select: { name: true, email: true } }, _count: { select: { offers: true, consents: true } } } }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Students and records" title="Students" description="Admins see names and masked emails only. Phone numbers are encrypted and never shown here; only a college the student said yes to can open them. Every admin action is written to the audit log." />
      <Panel title={`Documents to check · ${toCheck.length}`} pad={false}>
        {toCheck.length === 0 ? <p className="px-4 py-5 text-sm text-muted">No uploaded documents waiting.</p> : (
          <Table>
            <thead><tr><Th>Student</Th><Th>Document</Th><Th>File</Th><Th>Uploaded</Th><Th /></tr></thead>
            <tbody>{toCheck.map((r) => <tr key={r.id}><Td>{r.student.user.name ?? maskEmail(r.student.user.email)}</Td><Td>{r.label}</Td><Td><a href={`/api/admin/records/${r.id}`} target="_blank" className="link text-xs">Open {r.value}</a></Td><Td className="text-xs text-muted">{fmtDate(r.createdAt)}</Td><Td><CheckRecordButton id={r.id} /></Td></tr>)}</tbody>
          </Table>
        )}
      </Panel>
      <div className="rounded-lg border border-rule bg-paper">
        <Table>
          <thead><tr><Th>Student</Th><Th className="text-right">JEE Main CRL</Th><Th className="text-right">Score</Th><Th>Visibility</Th><Th>Minor</Th><Th className="text-right">Offers</Th><Th className="text-right">Consents</Th><Th>Joined</Th></tr></thead>
          <tbody>
            {students.map((s) => (
              <tr key={s.userId}>
                <Td>{s.user.name ?? "—"}<div className="text-xs text-muted">{maskEmail(s.user.email)}</div></Td>
                <Td className="num text-right">{fmtInt(s.jeeMainRank)} {s.rankIsPredicted ? <Prov kind="forecast" /> : null}</Td>
                <Td className="num text-right">{s.score ?? "—"}</Td>
                <Td>{s.discoverable ? <Tag tone="safe">{s.autoShare ? "open profile" : "discoverable"}</Tag> : <Tag>hidden</Tag>}</Td>
                <Td>{s.isMinor ? <Tag tone={s.guardianApprovedAt ? "safe" : "accent"}>{s.guardianApprovedAt ? "guardian ok" : "awaiting guardian"}</Tag> : "—"}</Td>
                <Td className="num text-right">{s._count.offers}</Td>
                <Td className="num text-right">{s._count.consents}</Td>
                <Td className="text-xs text-muted">{fmtDate(s.createdAt)}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>
    </div>
  );
}
