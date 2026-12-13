import { claimInstitution } from "@/app/actions/desk";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Tag } from "@/components/ui/bits";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { nameSearch, titleCase } from "@/lib/utils";

export default async function CollegeOnboarding({ searchParams }: { searchParams: Promise<{ q?: string; code?: string; error?: string }> }) {
  const user = await requireRole("institution", "/onboarding/college");
  const { q, code, error } = await searchParams;
  const results = q
    ? await db.institution.findMany({
        where: { OR: [{ AND: nameSearch(q, ["name", "aisheName", "city", "district"]) }, { aisheCode: { equals: q.trim().toUpperCase() } }] },
        orderBy: [{ nirfRank: { sort: "asc", nulls: "last" } }, { name: "asc" }],
        take: 12,
        select: { aisheCode: true, name: true, city: true, district: true, state: true, category: true, nirfRank: true, josaaType: true },
      })
    : [];
  const chosen = code ? await db.institution.findUnique({ where: { aisheCode: code } }) : null;

  return (
    <div>
      <div className="eyebrow">Admissions desk · step {chosen ? 2 : 1} of 2</div>
      <h1 className="mt-3 display text-[30px] font-medium">{chosen ? "Confirm your role" : "Find your institution"}</h1>
      <p className="mt-2 text-sm text-muted">We match every claim against the AISHE directory. A reviewer approves it, usually within one working day.</p>
      {error ? <p className="mt-4 rounded-md border border-danger/30 bg-danger-wash px-3 py-2 text-sm text-danger">{error === "notfound" ? "That institution code was not found." : "Please check the form."}</p> : null}

      {!chosen ? (
        <>
          <form className="mt-6 flex gap-2">
            <Input name="q" defaultValue={q} placeholder="Institution name or AISHE code (e.g. U-0467)" autoFocus />
            <Button type="submit">Search</Button>
          </form>
          <ul className="mt-4 divide-y divide-rule rounded-lg border border-rule bg-paper">
            {results.map((r) => (
              <li key={r.aisheCode}>
                <a href={`?code=${r.aisheCode}`} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-wash">
                  <div>
                    <div className="font-medium">{titleCase(r.name)}</div>
                    <div className="text-xs text-muted">{[r.city ?? r.district, r.state].filter(Boolean).join(", ")} · {r.category} · {r.aisheCode}</div>
                  </div>
                  <div className="flex gap-1.5">{r.nirfRank ? <Tag tone="accent">NIRF #{r.nirfRank}</Tag> : null}{r.josaaType ? <Tag>{r.josaaType}</Tag> : null}</div>
                </a>
              </li>
            ))}
            {q && !results.length ? <li className="px-4 py-6 text-center text-sm text-muted">No match. Try the shorter name, or your AISHE code.</li> : null}
          </ul>
        </>
      ) : (
        <form action={claimInstitution} className="mt-6 space-y-4 rounded-lg border border-rule bg-paper p-6">
          <div className="rounded-md bg-wash px-4 py-3">
            <div className="font-medium">{titleCase(chosen.name)}</div>
            <div className="text-xs text-muted">{chosen.state} · AISHE {chosen.aisheCode}</div>
          </div>
          <input type="hidden" name="aisheCode" value={chosen.aisheCode} />
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Your designation"><Input name="designation" required placeholder="Admissions Officer" /></Field>
            <Field label="Official email" hint="On the institution's domain, for verification"><Input name="officialEmail" type="email" required defaultValue={user.email ?? ""} /></Field>
            <Field label="Office phone (optional)"><Input name="phone" inputMode="numeric" maxLength={10} /></Field>
          </div>
          <div className="flex items-center justify-between pt-2">
            <a href="/onboarding/college" className="text-sm text-muted hover:text-ink">Choose a different institution</a>
            <Button type="submit">Submit for review</Button>
          </div>
        </form>
      )}
    </div>
  );
}
