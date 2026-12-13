import { BuyPack } from "@/components/desk/buy-pack";
import { Notice, PageHeader, Panel, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireInstitution } from "@/lib/auth/guards";
import { creditBalance, CREDIT_BACK_HOURS, PACKS } from "@/lib/credits";
import { db } from "@/lib/db";
import { razorpayConfigured, razorpayTestMode } from "@/lib/payments/razorpay";
import { fmtDateTime, fmtInr } from "@/lib/utils";

export default async function Credits() {
  const { institution, approved } = await requireInstitution("/desk/credits");
  const [balance, ledger, payments] = await Promise.all([
    creditBalance(institution.id),
    db.creditLedger.findMany({ where: { institutionId: institution.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.payment.findMany({ where: { institutionId: institution.id }, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Credits and billing" title={`${balance} Connect Credits`} description={`One credit opens one student's contact details, only after they agreed to share them. If the student withdraws within ${CREDIT_BACK_HOURS} hours, the credit comes back automatically.`} />
      {!razorpayConfigured() ? (
        <Notice tone="accent" title="Payments are not switched on yet">
          The site owner needs to add Razorpay keys (RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET). Test keys are free from the Razorpay dashboard.
        </Notice>
      ) : razorpayTestMode() ? <Notice>Razorpay test mode: use Razorpay&apos;s test cards or UPI ID success@razorpay. No real money moves.</Notice> : null}
      <div className="grid gap-4 md:grid-cols-3">
        {Object.values(PACKS).map((p) => (
          <div key={p.id} className="flex flex-col rounded-lg border border-rule bg-paper p-5">
            <div className="flex items-baseline justify-between">
              <h3 className="font-semibold">{p.name}</h3>
              <span className="num text-sm text-muted">{p.credits} credits</span>
            </div>
            <div className="num display mt-3 text-[32px] font-medium text-brand">{fmtInr(p.pricePaise / 100)}</div>
            <div className="text-xs text-muted">{fmtInr(p.pricePaise / 100 / p.credits)} per contact · GST extra</div>
            <p className="mt-3 flex-1 text-sm text-muted">{p.note}</p>
            <div className="mt-4"><BuyPack pack={p.id} label={p.name} disabled={!approved || !razorpayConfigured()} /></div>
          </div>
        ))}
      </div>
      <Panel title="Ledger" action={<span className="text-xs text-muted">Append-only · balance is the sum</span>} pad={false}>
        <Table>
          <thead><tr><Th>When</Th><Th>Entry</Th><Th>Note</Th><Th className="text-right">Credits</Th></tr></thead>
          <tbody>
            {ledger.map((l) => (
              <tr key={l.id}>
                <Td className="text-xs text-muted whitespace-nowrap">{fmtDateTime(l.createdAt)}</Td>
                <Td><Tag tone={l.delta > 0 ? "safe" : "neutral"}>{l.reason.replace("_", " ").toLowerCase()}</Tag></Td>
                <Td className="text-xs text-muted">{l.note}</Td>
                <Td className={`num text-right font-semibold ${l.delta > 0 ? "text-safe" : ""}`}>{l.delta > 0 ? `+${l.delta}` : l.delta}</Td>
              </tr>
            ))}
            {ledger.length === 0 ? <tr><Td colSpan={4} className="py-6 text-center text-muted">No entries yet.</Td></tr> : null}
          </tbody>
        </Table>
      </Panel>
      {payments.length ? (
        <Panel title="Payments" pad={false}>
          <Table>
            <thead><tr><Th>Date</Th><Th>Pack</Th><Th>Order</Th><Th>Payment</Th><Th className="text-right">Amount</Th><Th>Status</Th></tr></thead>
            <tbody>
              {payments.map((p) => (
                <tr key={p.id}>
                  <Td className="text-xs text-muted">{fmtDateTime(p.createdAt)}</Td>
                  <Td>{p.pack}</Td>
                  <Td className="font-mono text-[11px]">{p.razorpayOrderId}</Td>
                  <Td className="font-mono text-[11px]">{p.razorpayPaymentId ?? "—"}</Td>
                  <Td className="num text-right">{fmtInr(p.amountPaise / 100)}</Td>
                  <Td><Tag tone={p.status === "PAID" ? "safe" : p.status === "FAILED" ? "danger" : "neutral"}>{p.status.toLowerCase()}</Tag></Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      ) : null}
    </div>
  );
}
