import { GrantForm } from "@/components/admin/admin-buttons";
import { PageHeader, Panel, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { razorpayConfigured, razorpayTestMode } from "@/lib/payments/razorpay";
import { fmtDateTime, fmtInr, titleCase } from "@/lib/utils";

export default async function AdminPayments() {
  await requireRole("admin", "/admin/payments");
  const [payments, webhooks, insts, balances] = await Promise.all([
    db.payment.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { institution: { select: { name: true } } } }),
    db.webhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 20 }),
    db.institution.findMany({ where: { onSeatwise: true }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.creditLedger.groupBy({ by: ["institutionId"], _sum: { delta: true } }),
  ]);
  const bal = new Map(balances.map((b) => [b.institutionId, b._sum.delta ?? 0]));
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Payments and credits" title="Money in, credits out" description={`Razorpay: ${razorpayConfigured() ? (razorpayTestMode() ? "test mode" : "live") : "not configured; colleges cannot buy credits until keys are set"}. Webhook events are stored once by event id.`} />
      <Panel title="Grant or reverse credits"><GrantForm institutions={insts.map((i) => ({ id: i.id, name: titleCase(i.name) }))} /><p className="mt-2 text-xs text-muted">Use a negative number to reverse. Written to the ledger as GRANT or REVERSAL with your name.</p></Panel>
      <Panel title="Balances" pad={false}>
        <Table><thead><tr><Th>College</Th><Th className="text-right">Credits</Th></tr></thead><tbody>{insts.map((i) => <tr key={i.id}><Td>{titleCase(i.name)}</Td><Td className="num text-right">{bal.get(i.id) ?? 0}</Td></tr>)}</tbody></Table>
      </Panel>
      <Panel title="Payments" pad={false}>
        <Table>
          <thead><tr><Th>When</Th><Th>College</Th><Th>Pack</Th><Th>Order</Th><Th className="text-right">Amount</Th><Th>Status</Th></tr></thead>
          <tbody>{payments.map((p) => <tr key={p.id}><Td className="text-xs text-muted">{fmtDateTime(p.createdAt)}</Td><Td>{titleCase(p.institution.name)}</Td><Td>{p.pack}</Td><Td className="font-mono text-[11px]">{p.razorpayOrderId}</Td><Td className="num text-right">{fmtInr(p.amountPaise / 100)}</Td><Td><Tag tone={p.status === "PAID" ? "safe" : p.status === "FAILED" ? "danger" : "neutral"}>{p.status.toLowerCase()}</Tag></Td></tr>)}</tbody>
        </Table>
      </Panel>
      <Panel title="Webhook events" pad={false}>
        <Table><thead><tr><Th>Received</Th><Th>Event</Th><Th>Id</Th></tr></thead><tbody>{webhooks.length ? webhooks.map((w) => <tr key={w.id}><Td className="text-xs text-muted">{fmtDateTime(w.receivedAt)}</Td><Td>{w.type}</Td><Td className="font-mono text-[11px]">{w.id}</Td></tr>) : <tr><Td colSpan={3} className="py-5 text-center text-muted">None yet. Point Razorpay webhooks to /api/payments/webhook.</Td></tr>}</tbody></Table>
      </Panel>
    </div>
  );
}
