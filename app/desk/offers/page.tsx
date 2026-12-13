import { createHash } from "node:crypto";

import { WithdrawOfferButton } from "@/components/desk/desk-buttons";
import { Empty, PageHeader, Stat, StatRow, Tag } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireInstitution } from "@/lib/auth/guards";
import { WEEKLY_OFFER_CAP } from "@/lib/credits";
import { db } from "@/lib/db";
import { daysAgo, fmtDate, fmtInr, fmtPct } from "@/lib/utils";

const code = (id: string) => "SW-" + createHash("sha256").update(id).digest("hex").slice(0, 6).toUpperCase();
const TONE: Record<string, "safe" | "info" | "neutral" | "danger" | "accent"> = { SENT: "info", SEEN: "accent", ACCEPTED: "safe", DECLINED: "neutral", EXPIRED: "neutral", WITHDRAWN: "neutral" };

export default async function DeskOffers() {
  const { institution } = await requireInstitution("/desk/offers");
  await db.offer.updateMany({ where: { institutionId: institution.id, status: { in: ["SENT", "SEEN"] }, expiresAt: { lt: new Date() } }, data: { status: "EXPIRED" } });
  const offers = await db.offer.findMany({ where: { institutionId: institution.id }, orderBy: { createdAt: "desc" }, take: 300, include: { programme: { select: { branch: true } } } });
  const week = offers.filter((o) => o.createdAt > daysAgo(7)).length;
  const decided = offers.filter((o) => ["ACCEPTED", "DECLINED", "EXPIRED"].includes(o.status));
  const scored = decided.filter((o) => o.predictedAccept != null);
  const predicted = scored.length ? scored.reduce((a, o) => a + (o.predictedAccept ?? 0), 0) / scored.length : null;
  const actual = decided.length ? decided.filter((o) => o.status === "ACCEPTED").length / decided.length : null;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Offers sent" title="Offers and invitations" description={`You can send up to ${WEEKLY_OFFER_CAP} in any seven days. Each student can hold ten open offers, so offers that fit get read.`} />
      <StatRow>
        <Stat label="Sent this week" value={`${week} / ${WEEKLY_OFFER_CAP}`} />
        <Stat label="Open" value={offers.filter((o) => ["SENT", "SEEN"].includes(o.status)).length} />
        <Stat label="Predicted acceptance" value={predicted == null ? "—" : fmtPct(predicted)} sub={scored.length ? `${scored.length} answered offers with a prediction` : "model starts after 40 answered offers"} />
        <Stat label="Actual acceptance" value={actual == null ? "—" : fmtPct(actual)} sub={`${decided.length} decided`} />
      </StatRow>
      {offers.length === 0 ? <Empty title="No offers yet">Find students and send your first offer. It is free to send.</Empty> : (
        <div className="rounded-lg border border-rule bg-paper">
          <Table>
            <thead><tr><Th>Student</Th><Th>Type</Th><Th>Programme</Th><Th className="text-right">Scholarship</Th><Th className="text-right">Predicted</Th><Th>Status</Th><Th>Expires</Th><Th /></tr></thead>
            <tbody>
              {offers.map((o) => (
                <tr key={o.id}>
                  <Td className="font-mono text-xs">{code(o.studentId)}</Td>
                  <Td className="text-xs">{o.kind === "OFFER" ? "Offer" : "Invitation"}</Td>
                  <Td>{o.programme?.branch ?? "—"}</Td>
                  <Td className="num text-right">{fmtInr(o.scholarshipInr)}</Td>
                  <Td className="num text-right">{o.predictedAccept == null ? "—" : fmtPct(o.predictedAccept)}</Td>
                  <Td><Tag tone={TONE[o.status]}>{o.status.toLowerCase()}</Tag></Td>
                  <Td className="text-xs text-muted">{fmtDate(o.expiresAt)}</Td>
                  <Td>{["SENT", "SEEN"].includes(o.status) ? <WithdrawOfferButton id={o.id} /> : null}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        </div>
      )}
    </div>
  );
}
