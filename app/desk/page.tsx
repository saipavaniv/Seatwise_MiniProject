import Link from "next/link";

import { Bars } from "@/components/charts/charts";
import { PageHeader, Panel, Stat, StatRow } from "@/components/ui/bits";
import { ButtonLink } from "@/components/ui/button";
import { requireInstitution } from "@/lib/auth/guards";
import { creditBalance, respectScore } from "@/lib/credits";
import { db } from "@/lib/db";
import { daysAgo, fmtDateTime, fmtInt, fmtPct } from "@/lib/utils";

export default async function DeskHome() {
  const { institution } = await requireInstitution("/desk");
  const since = daysAgo(30);
  const [balance, respect, offers, unlocks, viewers, branchDemand, recent] = await Promise.all([
    creditBalance(institution.id),
    respectScore(institution.id),
    db.offer.groupBy({ by: ["status"], where: { institutionId: institution.id }, _count: true }),
    db.unlock.count({ where: { institutionId: institution.id } }),
    db.intentEvent.groupBy({ by: ["anonymousId"], where: { institutionId: institution.id, createdAt: { gte: since } } }),
    db.intentEvent.groupBy({ by: ["branch"], where: { institutionId: institution.id, createdAt: { gte: since }, branch: { not: null } }, _count: true, orderBy: { _count: { branch: "desc" } }, take: 8 }),
    db.auditLog.findMany({ where: { entityId: institution.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const count = (s: string[]) => offers.filter((o) => s.includes(o.status)).reduce((a, o) => a + o._count, 0);
  const sent = count(["SENT", "SEEN", "ACCEPTED", "DECLINED", "EXPIRED", "WITHDRAWN"]);
  const seen = count(["SEEN", "ACCEPTED", "DECLINED"]);
  const accepted = count(["ACCEPTED"]);
  const funnel = [
    ["Offers sent", sent],
    ["Seen by student", seen],
    ["Accepted", accepted],
    ["Contacts opened", unlocks],
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Overview" title="Admissions desk" description="Students who fit your seats, the offers you have made, and what students thought of your outreach." actions={<ButtonLink href="/desk/students">Find students</ButtonLink>} />
      <StatRow>
        <Stat label="Connect Credits" value={balance} sub={<Link href="/desk/credits" className="link">Buy more</Link>} />
        <Stat label="Students viewing your page" value={fmtInt(viewers.length)} sub="last 30 days, personalisation on" />
        <Stat label="Accepted, waiting for you" value={fmtInt(accepted - Math.min(accepted, unlocks))} sub={<Link href="/desk/contacts" className="link">Open contacts</Link>} />
        <Stat label="Respect Score" value={respect.score == null ? "—" : fmtPct(respect.score)} sub={respect.n ? `${respect.n} ratings · ${respect.spam} spam` : "No ratings yet"} />
      </StatRow>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Offer funnel">
          <div className="space-y-3">
            {funnel.map(([label, n]) => (
              <div key={label}>
                <div className="flex justify-between text-sm"><span>{label}</span><span className="num">{fmtInt(n)}{sent ? <span className="ml-2 text-xs text-muted">{fmtPct(n / sent)}</span> : null}</span></div>
                <div className="mt-1 h-2 rounded-sm bg-wash-2"><div className="h-2 rounded-sm bg-brand" style={{ width: `${sent ? (n / sent) * 100 : 0}%` }} /></div>
              </div>
            ))}
          </div>
        </Panel>
        <Panel title="What visitors to your page look for" action={<span className="text-xs text-muted">Aggregated · last 30 days</span>}>
          {branchDemand.length ? <Bars data={branchDemand.map((b) => ({ x: (b.branch ?? "").split(" ")[0]!, value: b._count }))} /> : <p className="text-sm text-muted">Not enough visits yet. Counts appear once students with personalisation on view your page.</p>}
          <p className="mt-2 text-xs text-muted">Counts of courses students were browsing when they viewed your page. No individual is identifiable.</p>
        </Panel>
      </div>
      <Panel title="Recent activity" pad={false}>
        <ul className="divide-y divide-rule text-sm">
          {recent.length === 0 ? <li className="px-4 py-4 text-muted">Nothing yet.</li> : null}
          {recent.map((a) => (
            <li key={a.id} className="flex justify-between px-4 py-2.5"><span>{a.action.replace(/[._]/g, " ")}</span><span className="font-mono text-xs text-subtle">{fmtDateTime(a.createdAt)}</span></li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
