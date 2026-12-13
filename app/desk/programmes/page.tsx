import { saveProgramme } from "@/app/actions/desk";
import { Notice, PageHeader, Panel, Prov } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { requireInstitution } from "@/lib/auth/guards";
import { db } from "@/lib/db";

export default async function DeskProgrammes({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const { institution } = await requireInstitution("/desk/programmes");
  const q = await searchParams;
  const programmes = await db.programme.findMany({ where: { institutionId: institution.id }, orderBy: [{ source: "asc" }, { branch: "asc" }] });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Programmes and fees" title="What you offer" description="JoSAA programmes come from official data and cannot be renamed. Add seats, fees and scholarship rules; they appear on your public page labelled “Reported by college”." />
      {q.saved ? <Notice tone="safe">Saved.</Notice> : null}
      {q.error ? <Notice tone="danger">{q.error === "approval" ? "Editing opens after your account is approved." : "Please check the values."}</Notice> : null}
      <div className="space-y-2">
        {programmes.map((p) => (
          <form key={p.id} action={saveProgramme} className="grid items-end gap-3 rounded-lg border border-rule bg-paper p-3 md:grid-cols-[2fr_90px_140px_2fr_auto]">
            <input type="hidden" name="id" value={p.id} />
            <input type="hidden" name="branch" value={p.branch} />
            <div>
              <div className="text-sm font-medium">{p.branch}</div>
              <div className="mt-0.5">{p.source === "josaa" ? <Prov kind="official" /> : <Prov kind="college" />} <span className="text-xs text-muted">{p.degreeShort}</span></div>
            </div>
            <Field label="Seats"><Input name="seats" type="number" defaultValue={p.seats ?? ""} /></Field>
            <Field label="Annual fee (₹)"><Input name="annualFeeInr" type="number" defaultValue={p.annualFeeInr ?? ""} /></Field>
            <Field label="Scholarship rule"><Input name="scholarshipNote" defaultValue={p.scholarshipNote ?? ""} placeholder="e.g. 50% tuition waiver for family income under ₹5 L" /></Field>
            <Button type="submit" variant="secondary" size="md">Save</Button>
          </form>
        ))}
      </div>
      <Panel title="Add a programme">
        <form action={saveProgramme} className="grid items-end gap-3 md:grid-cols-[2fr_90px_140px_2fr_auto]">
          <Field label="Name"><Input name="branch" required placeholder="B.Tech Computer Science (AI)" /></Field>
          <Field label="Seats"><Input name="seats" type="number" /></Field>
          <Field label="Annual fee (₹)"><Input name="annualFeeInr" type="number" /></Field>
          <Field label="Scholarship rule"><Input name="scholarshipNote" /></Field>
          <Button type="submit">Add</Button>
        </form>
      </Panel>
    </div>
  );
}
