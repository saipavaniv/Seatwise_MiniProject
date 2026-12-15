import { redirect } from "next/navigation";

import { uploadScorecard } from "@/app/actions/student";
import { ProfileForm, type ProfileInitial } from "@/components/student/profile-form";
import { Notice, PageHeader, Panel, Prov, type Provenance } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Table, Td, Th } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/guards";
import type { Stream } from "@/lib/courses";
import { db } from "@/lib/db";
import { decryptField } from "@/lib/field-crypto";
import { examCatalog } from "@/lib/exams-server";
import { STATES } from "@/lib/recommend/branches";
import { fmtDate } from "@/lib/utils";

const STATUS: Record<string, Provenance> = { SELF_REPORTED: "self", PREDICTED: "forecast", UPLOADED: "uploaded", CHECKED: "checked" };

export default async function Profile({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireRole("student", "/me/profile");
  const q = await searchParams;
  const [sp, catalog] = await Promise.all([
    db.studentProfile.findUnique({ where: { userId: user.id }, include: { records: { orderBy: { createdAt: "desc" }, omit: { fileData: true } }, exams: true } }),
    examCatalog(),
  ]);
  if (!sp?.onboardedAt) redirect("/onboarding/student");
  const initial: ProfileInitial = {
    class12Status: (sp.class12Status as "appearing" | "passed") ?? "passed", class12Percent: sp.class12Percent ?? undefined, stream: (sp.stream as Stream) ?? null,
    category: sp.category as ProfileInitial["category"], gender: sp.gender as "Neutral" | "Female", homeState: sp.homeState ?? STATES[0],
    exams: sp.exams.map((e) => ({ examId: e.examId, status: e.status as "planning" | "appeared" | "result", score: e.score ?? undefined })),
    jeeMainPercentile: sp.jeeMainPercentile ?? undefined, categoryRank: sp.categoryRank ?? undefined, courses: sp.courses, states: sp.states,
    ownershipPref: sp.ownershipPref as "any" | "government" | "private", budgetInr: sp.budgetInr ?? undefined, wantsScholarship: sp.wantsScholarship,
    phone: decryptField(sp.phone, user.id) ?? "", city: sp.city ?? "", aboutMe: sp.aboutMe ?? "",
  };
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="My profile" title="Everything you have told us" description="Change anything here. Colleges see bands and labels, never these exact values, unless you share them when you accept an offer." />
      {q.uploaded ? <Notice tone="safe">Uploaded. A reviewer checks documents within two working days, and colleges then see a ‘checked’ label.</Notice> : null}
      {q.error ? <Notice tone="danger">{q.error === "type" ? "Upload a PDF, PNG or JPG under 2 MB." : "That file could not be uploaded. Please try again."}</Notice> : null}

      <ProfileForm initial={initial} catalog={catalog} states={[...STATES]} />

      <Panel title="Documents" pad={false}>
        <Table>
          <thead><tr><Th>Record</Th><Th>Value</Th><Th>Status</Th><Th>Added</Th></tr></thead>
          <tbody>
            {sp.records.length === 0 ? <tr><Td className="text-muted">Nothing yet.</Td><Td /><Td /><Td /></tr> : null}
            {sp.records.map((r) => (
              <tr key={r.id}><Td>{r.label}</Td><Td className="num">{r.value}</Td><Td><Prov kind={STATUS[r.status] ?? "self"} /></Td><Td className="text-muted">{fmtDate(r.createdAt)}</Td></tr>
            ))}
          </tbody>
        </Table>
        <form action={uploadScorecard} className="flex flex-wrap items-end gap-3 border-t border-rule p-4">
          <Field label="Upload a marksheet or scorecard" className="min-w-[220px] flex-1">
            <input type="file" name="file" accept=".pdf,.png,.jpg,.jpeg" required className="block w-full text-sm file:mr-3 file:h-9 file:rounded-md file:border file:border-rule-strong file:bg-paper file:px-3 file:text-sm" />
          </Field>
          <Field label="Type">
            <Select name="kind" defaultValue="CLASS12"><option value="CLASS12">Class 12 marksheet</option><option value="JEE_MAIN">JEE Main scorecard</option><option value="JEE_ADVANCED">JEE Advanced scorecard</option><option value="EXAM">Other entrance exam scorecard</option></Select>
          </Field>
          <Button type="submit" variant="secondary">Upload</Button>
        </form>
      </Panel>
    </div>
  );
}
