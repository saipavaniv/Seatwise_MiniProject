import { Bars } from "@/components/charts/charts";
import { PageHeader, Panel, Stat, StatRow } from "@/components/ui/bits";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { EVENT_WEIGHTS, HALF_LIFE_DAYS, scoreIntent } from "@/lib/intent/engine";
import { daysAgo, fmtInt, fmtPct, titleCase } from "@/lib/utils";

export default async function IntentAdmin() {
  await requireRole("admin", "/admin/intent");
  const since = daysAgo(30);
  const [logs, personalised, events, anon, linked, byType, byBranch, byInst] = await Promise.all([
    db.cookieConsentLog.count(),
    db.cookieConsentLog.count({ where: { personalise: true } }),
    db.intentEvent.count({ where: { createdAt: { gte: since } } }),
    db.intentEvent.groupBy({ by: ["anonymousId"], where: { createdAt: { gte: since } } }).then((r) => r.length),
    db.intentEvent.groupBy({ by: ["userId"], where: { createdAt: { gte: since }, userId: { not: null } } }).then((r) => r.length),
    db.intentEvent.groupBy({ by: ["type"], where: { createdAt: { gte: since } }, _count: true }),
    db.intentEvent.groupBy({ by: ["branch"], where: { createdAt: { gte: since }, branch: { not: null } }, _count: true, orderBy: { _count: { branch: "desc" } }, take: 10 }),
    db.intentEvent.groupBy({ by: ["institutionId"], where: { createdAt: { gte: since }, institutionId: { not: null } }, _count: true, orderBy: { _count: { institutionId: "desc" } }, take: 10 }),
  ]);
  const names = new Map((await db.institution.findMany({ where: { id: { in: byInst.map((b) => b.institutionId!) } }, select: { id: true, name: true } })).map((i) => [i.id, i.name]));
  // Live accuracy on real accounts: students who stated courses and have at least 5 events.
  const withPrefs = await db.studentProfile.findMany({ where: { branches: { isEmpty: false } }, select: { userId: true, branches: true }, take: 2000 });
  const evs = await db.intentEvent.findMany({ where: { userId: { in: withPrefs.map((p) => p.userId) }, branch: { not: null } }, select: { userId: true, type: true, weight: true, branch: true, state: true, institutionId: true, createdAt: true } });
  const byUser = new Map<string, typeof evs>();
  for (const e of evs) byUser.set(e.userId!, [...(byUser.get(e.userId!) ?? []), e]);
  let evaluated = 0;
  let hits = 0;
  for (const p of withPrefs) {
    const list = byUser.get(p.userId);
    if (!list || list.length < 5) continue;
    evaluated++;
    const top = scoreIntent(list).branches[0]?.key;
    if (top && p.branches.includes(top)) hits++;
  }
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Intent Engine" title="What students are looking for" description={`First-party events, recorded only after a visitor allows personalisation, and never for under-18s without guardian approval. Scores decay with a ${HALF_LIFE_DAYS}-day half-life.`} />
      <StatRow>
        <Stat label="Cookie choices recorded" value={fmtInt(logs)} sub={logs ? `${fmtPct(personalised / logs)} allowed personalisation` : "—"} />
        <Stat label="Events, 30 days" value={fmtInt(events)} />
        <Stat label="Browsers, 30 days" value={fmtInt(anon)} />
        <Stat label="Signed-in students" value={fmtInt(linked)} sub="anonymous history merged at sign-in" />
      </StatRow>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Courses browsed · 30 days"><Bars data={byBranch.map((b) => ({ x: (b.branch ?? "").split(" ")[0]!, value: b._count }))} /></Panel>
        <Panel title="Events by type and weight" pad={false}>
          <Table><thead><tr><Th>Event</Th><Th className="text-right">Weight</Th><Th className="text-right">Count</Th></tr></thead>
            <tbody>{Object.entries(EVENT_WEIGHTS).map(([t, w]) => <tr key={t}><Td className="font-mono text-xs">{t}</Td><Td className="num text-right">{w}</Td><Td className="num text-right">{fmtInt(byType.find((b) => b.type === t)?._count ?? 0)}</Td></tr>)}</tbody>
          </Table>
        </Panel>
      </div>
      <Panel title="Most-viewed colleges · 30 days" pad={false}>
        <Table><thead><tr><Th>College</Th><Th className="text-right">Events</Th></tr></thead><tbody>{byInst.map((b) => <tr key={b.institutionId}><Td>{titleCase(names.get(b.institutionId!) ?? "")}</Td><Td className="num text-right">{fmtInt(b._count)}</Td></tr>)}</tbody></Table>
      </Panel>
      <Panel title="Accuracy on real students">
        {evaluated ? (
          <p className="text-sm text-ink-2">
            For <span className="num font-semibold">{evaluated}</span> signed-in students with stated courses and at least five events, the top inferred course is one they chose
            <span className="num font-semibold"> {fmtPct(hits / evaluated)}</span> of the time. A random pick among {11} course families would be right about 9% of the time.
          </p>
        ) : (
          <p className="text-sm text-muted">Appears once signed-in students with stated courses have at least five browsing events each.</p>
        )}
      </Panel>
    </div>
  );
}
