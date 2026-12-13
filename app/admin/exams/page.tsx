import { updateExam } from "@/app/actions/admin";
import { Notice, PageHeader } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/field";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { statusLine, type ExamEvent } from "@/lib/exams";
import { fmtDate } from "@/lib/utils";

export default async function AdminExams({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireRole("admin", "/admin/exams");
  const q = await searchParams;
  const exams = await db.exam.findMany({ orderBy: { verifiedAt: "asc" } });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Data" title="Exams and dates" description="When a body announces or changes a date, correct it here and paste the notice link. Students see the new date and the new ‘last checked’ date at once. Oldest-checked first." />
      {q.saved ? <Notice tone="safe">Saved {q.saved}.</Notice> : null}
      {q.error ? <Notice tone="danger" title={`Could not save ${q.error}`}>{q.why}</Notice> : null}
      {exams.map((e) => {
        const events = e.events as unknown as ExamEvent[];
        const st = statusLine(events);
        return (
          <form key={e.id} id={e.id} action={updateExam} className="scroll-mt-20 rounded-lg border border-rule bg-paper">
            <input type="hidden" name="id" value={e.id} />
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rule px-4 py-3">
              <div><span className="font-semibold">{e.name}</span> <span className="text-xs text-muted">· {e.scope} · {st.text}</span></div>
              <span className="font-mono text-[11px] text-subtle">checked {fmtDate(e.verifiedAt)}</span>
            </div>
            <div className="grid gap-4 p-4 md:grid-cols-[1fr_280px]">
              <Field label="Dates (JSON)" hint='[{"label":"Exam","kind":"exam","start":"2027-05-02"}, …]. Use "YYYY-MM" with "approx": true for an expected month.'>
                <Textarea name="events" rows={Math.min(10, events.length * 2 + 2)} defaultValue={JSON.stringify(events, null, 1)} className="font-mono text-xs" />
              </Field>
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <Field label="Min % (general)"><Input name="minGeneral" type="number" step="0.5" defaultValue={e.minGeneral ?? ""} /></Field>
                  <Field label="Min % (reserved)"><Input name="minReserved" type="number" step="0.5" defaultValue={e.minReserved ?? ""} /></Field>
                </div>
                <Field label="Marks note"><Input name="marksNote" defaultValue={e.marksNote ?? ""} /></Field>
                <Field label="Official site"><Input name="website" defaultValue={e.website} /></Field>
                <Field label="Notice link (source)"><Input name="source" placeholder="https://…" /></Field>
                <Button type="submit" size="sm">Save and mark checked</Button>
              </div>
            </div>
          </form>
        );
      })}
    </div>
  );
}
