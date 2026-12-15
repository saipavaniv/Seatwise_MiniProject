import { PageHeader } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { maskEmail } from "@/lib/privacy";
import { fmtDateTime } from "@/lib/utils";

export default async function Audit() {
  await requireRole("admin", "/admin/audit");
  const rows = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const actors = new Map((await db.user.findMany({ where: { id: { in: rows.map((r) => r.actorId).filter(Boolean) as string[] } }, select: { id: true, email: true } })).map((u) => [u.id, u.email]));
  return (
    <div>
      <PageHeader eyebrow="Audit log" title="Every action that matters" description="Consents, unlocks, payments, approvals, exports and deletions. Append-only." />
      <div className="rounded-lg border border-rule bg-paper">
        <Table>
          <thead><tr><Th>When</Th><Th>Actor</Th><Th>Action</Th><Th>Entity</Th><Th>Detail</Th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.id}><Td className="text-xs text-muted whitespace-nowrap">{fmtDateTime(r.createdAt)}</Td><Td className="text-xs">{r.actorId ? (maskEmail(actors.get(r.actorId)) ?? r.actorId.slice(0, 8)) : "system"}</Td><Td className="font-mono text-xs">{r.action}</Td><Td className="text-xs">{r.entity}</Td><Td className="max-w-md truncate font-mono text-[11px] text-subtle">{r.meta ? JSON.stringify(r.meta) : ""}</Td></tr>)}</tbody>
        </Table>
      </div>
    </div>
  );
}
