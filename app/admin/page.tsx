import Link from "next/link";

import { Bars } from "@/components/charts/charts";
import { PageHeader, Panel, Stat, StatRow } from "@/components/ui/bits";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { daysAgo, fmtInr, fmtInt, fmtPct } from "@/lib/utils";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ demo?: string }> }) {
  await requireRole("admin", "/admin");
  // Real numbers by default. ?demo=1 shows the sample marketplace from `npm run demo:on`, never mixed with real data.
  const demo = (await searchParams).demo === "1";
  const inst = { isDemo: demo };
  const since = daysAgo(14);
  const [paid, sold, spent, back, students, discoverable, offers, accepted, unlocks, ratings, pending, members, daily, demoColleges] = await Promise.all([
    db.payment.aggregate({ where: { status: "PAID", provider: demo ? "demo" : "razorpay", institution: inst }, _sum: { amountPaise: true }, _count: true }),
    db.creditLedger.aggregate({ where: { reason: "PURCHASE", institution: inst }, _sum: { delta: true } }),
    db.creditLedger.aggregate({ where: { reason: "UNLOCK", institution: inst }, _sum: { delta: true } }),
    db.creditLedger.aggregate({ where: { reason: "CREDIT_BACK", institution: inst }, _sum: { delta: true } }),
    db.studentProfile.count({ where: { user: { isDemo: demo } } }),
    db.studentProfile.count({ where: { discoverable: true, user: { isDemo: demo } } }),
    db.offer.count({ where: { institution: inst } }),
    db.offer.count({ where: { status: "ACCEPTED", institution: inst } }),
    db.unlock.count({ where: { consent: { institution: inst } } }),
    db.contactRating.groupBy({ by: ["rating"], where: { consent: { institution: inst } }, _count: true }),
    db.institutionMember.count({ where: { status: "PENDING", institution: inst } }),
    db.institutionMember.count({ where: { status: "APPROVED", institution: inst } }),
    db.$queryRaw<{ d: string; offers: bigint; unlocks: bigint }[]>`
      select to_char(g.d, 'DD Mon') as d,
        (select count(*) from "Offer" o join "Institution" i on i.id = o."institutionId" where o."createdAt"::date = g.d and i."isDemo" = ${demo}) as offers,
        (select count(*) from "Unlock" u join "Institution" i on i.id = u."institutionId" where u."createdAt"::date = g.d and i."isDemo" = ${demo}) as unlocks
      from generate_series(${since}::date, now()::date, '1 day') as g(d) order by g.d`,
    db.institution.count({ where: { isDemo: true } }),
  ]);
  const totalRatings = ratings.reduce((a, r) => a + r._count, 0);
  const helpful = ratings.find((r) => r.rating === "HELPFUL")?._count ?? 0;
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={demo ? "Admin console · demo data" : "Admin console"}
        title={demo ? "Sample marketplace" : "Marketplace health"}
        description={demo ? "Numbers from the sample colleges and students created by npm run demo:on. Sample payments are not real money and never appear in the real view." : "Revenue counts captured Razorpay payments only. Admin credit grants are shown separately in Payments."}
      />
      {demoColleges ? (
        <div className="flex gap-2 text-sm">
          <Link href="/admin" className={`rounded-full border px-3 py-1 ${demo ? "border-rule" : "border-[var(--brand)] bg-[var(--brand)] text-white"}`}>Real data</Link>
          <Link href="/admin?demo=1" className={`rounded-full border px-3 py-1 ${demo ? "border-[var(--brand)] bg-[var(--brand)] text-white" : "border-rule"}`}>Demo marketplace ({demoColleges} sample colleges)</Link>
        </div>
      ) : null}
      <StatRow>
        <Stat label={demo ? "Sample revenue" : "Revenue (Razorpay)"} value={fmtInr((paid._sum.amountPaise ?? 0) / 100)} sub={`${paid._count} payments`} />
        <Stat label="Credits sold / used" value={`${fmtInt(sold._sum.delta ?? 0)} / ${fmtInt(-(spent._sum.delta ?? 0))}`} sub={`${fmtInt(back._sum.delta ?? 0)} returned within 48 h`} />
        <Stat label="Students" value={fmtInt(students)} sub={`${fmtPct(students ? discoverable / students : 0)} discoverable`} />
        <Stat label="Colleges approved" value={fmtInt(members)} sub={`${pending} waiting for review`} />
      </StatRow>
      <StatRow>
        <Stat label="Offers sent" value={fmtInt(offers)} />
        <Stat label="Accepted" value={fmtInt(accepted)} sub={offers ? fmtPct(accepted / offers) : "—"} />
        <Stat label="Contacts opened" value={fmtInt(unlocks)} sub={accepted ? `${fmtPct(Math.min(1, unlocks / Math.max(accepted, 1)))} of accepted` : "—"} />
        <Stat label="Contacts rated helpful" value={totalRatings ? fmtPct(helpful / totalRatings) : "—"} sub={`${totalRatings} ratings`} />
      </StatRow>
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Offers per day · last 14 days"><Bars data={daily.map((d) => ({ x: d.d, value: Number(d.offers) }))} /></Panel>
        <Panel title="Contacts opened per day · last 14 days"><Bars data={daily.map((d) => ({ x: d.d, value: Number(d.unlocks) }))} color="#1f5c58" /></Panel>
      </div>
    </div>
  );
}
