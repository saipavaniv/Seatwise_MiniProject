"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { saveProfile, type ProfileEditInput } from "@/app/actions/student";
import { ChipToggle, ExamPicker, Segmented, type ExamPick, type JeeExtras } from "@/components/student/exam-picker";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { ABOUT_MAX } from "@/lib/about";
import { COURSE_GROUPS, coursesFor, STREAMS, type Stream } from "@/lib/courses";
import type { ExamLite } from "@/lib/exams";
import { cn } from "@/lib/utils";

export type ProfileInitial = Omit<ProfileEditInput, "exams" | "stream"> & { stream: Stream | null; exams: ExamPick[] };

export function ProfileForm({ initial, catalog, states }: { initial: ProfileInitial; catalog: ExamLite[]; states: string[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [f, setF] = useState(initial);
  const set = (p: Partial<ProfileInitial>) => setF((x) => ({ ...x, ...p }));
  const jee: JeeExtras = { jeeMainPercentile: f.jeeMainPercentile, categoryRank: f.categoryRank, gender: f.gender };

  function save() {
    setMsg(null);
    if (!f.stream) return setMsg({ ok: false, text: "Choose your stream." });
    if (f.exams.some((e) => e.status === "result" && e.score == null)) return setMsg({ ok: false, text: "Add your result, or switch that exam back to ‘Written’." });
    start(async () => {
      const r = await saveProfile({ ...f, stream: f.stream! });
      setMsg(r.ok ? { ok: true, text: "Saved. Your score, exam checks and suggestions were updated." } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <Section title="Marks and background">
        <div className="space-y-4">
          <Segmented value={f.class12Status} onChange={(x) => set({ class12Status: x })} options={[["appearing", "Writing boards"], ["passed", "Already passed"]] as const} />
          <div className="grid gap-4 md:grid-cols-4">
            <Field label={f.class12Status === "appearing" ? "Expected Class 12 %" : "Class 12 %"}><Input type="number" step="0.1" min={0} max={100} value={f.class12Percent ?? ""} onChange={(e) => set({ class12Percent: e.target.value === "" ? undefined : Number(e.target.value) })} /></Field>
            <Field label="Home state"><Select value={f.homeState} onChange={(e) => set({ homeState: e.target.value })}>{states.map((s) => <option key={s}>{s}</option>)}</Select></Field>
            <Field label="Category"><Select value={f.category} onChange={(e) => set({ category: e.target.value as ProfileInitial["category"] })}>{[["OPEN", "General"], ["EWS", "EWS"], ["OBC-NCL", "OBC (non-creamy)"], ["SC", "SC"], ["ST", "ST"]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="City (optional)"><Input value={f.city ?? ""} onChange={(e) => set({ city: e.target.value })} /></Field>
          </div>
          <div className="flex flex-wrap gap-2">
            {STREAMS.map((s) => <ChipToggle key={s.key} on={f.stream === s.key} sub={s.hint} onClick={() => set({ stream: s.key })}>{s.label}</ChipToggle>)}
          </div>
        </div>
      </Section>

      <Section title="Exams" id="exams">
        <ExamPicker catalog={catalog} value={f.exams} onChange={(exams) => set({ exams })} stream={f.stream} category={f.category} class12Percent={f.class12Percent} homeState={f.homeState} jee={jee} onJee={(p) => set(p)} />
      </Section>

      <Section title="What you want to study">
        <div className="space-y-4">
          {COURSE_GROUPS.map((g) => {
            const list = coursesFor(f.stream).filter((c) => c.group === g);
            if (!list.length) return null;
            return (
              <div key={g}>
                <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-subtle">{g}</div>
                <div className="flex flex-wrap gap-2">{list.map((c) => <ChipToggle key={c.slug} on={f.courses.includes(c.slug)} sub={f.courses[0] === c.slug ? "Main choice" : c.degree} onClick={() => set({ courses: f.courses.includes(c.slug) ? f.courses.filter((x) => x !== c.slug) : [...f.courses, c.slug].slice(0, 8) })}>{c.name}</ChipToggle>)}</div>
              </div>
            );
          })}
          <div>
            <div className="mb-2 text-[13px] font-medium">States you would study in</div>
            <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">{states.map((s) => <ChipToggle key={s} on={f.states.includes(s)} onClick={() => set({ states: f.states.includes(s) ? f.states.filter((x) => x !== s) : [...f.states, s].slice(0, 8) })}>{s}</ChipToggle>)}</div>
          </div>
          <div className="flex flex-wrap items-end gap-6">
            <div>
              <div className="mb-2 text-[13px] font-medium">College type</div>
              <Segmented value={f.ownershipPref} onChange={(x) => set({ ownershipPref: x })} options={[["any", "Either"], ["government", "Government"], ["private", "Private"]] as const} />
            </div>
            <Field label="Most your family can pay per year">
              <Select value={f.budgetInr ?? ""} onChange={(e) => set({ budgetInr: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">Prefer not to say</option>
                {[100000, 150000, 200000, 300000, 500000, 800000].map((v) => <option key={v} value={v}>Up to ₹{(v / 100000).toFixed(1).replace(".0", "")} lakh</option>)}
                <option value={2000000}>More than ₹8 lakh</option>
              </Select>
            </Field>
            <Checkbox label="I need a scholarship to attend" checked={f.wantsScholarship} onChange={(e) => set({ wantsScholarship: e.target.checked })} />
          </div>
          <Field label="Mobile number" hint="Hidden from colleges unless you share it" className="max-w-xs">
            <Input inputMode="numeric" maxLength={10} value={f.phone ?? ""} onChange={(e) => set({ phone: e.target.value.replace(/\D/g, "") })} />
          </Field>
        </div>
      </Section>

      <Section title="About me">
        <Field label="Shown to colleges anonymously" hint={`What you enjoy, what you are good at, what you hope to do. No phone, email or links. ${(f.aboutMe ?? "").length}/${ABOUT_MAX}`}>
          <Textarea rows={3} maxLength={ABOUT_MAX} value={f.aboutMe ?? ""} onChange={(e) => set({ aboutMe: e.target.value })} />
        </Field>
      </Section>

      <div className="sticky bottom-4 z-10 flex items-center gap-3 rounded-lg border border-rule bg-paper/95 p-3 shadow-[0_6px_20px_rgba(34,26,22,0.08)] backdrop-blur">
        <Button onClick={save} disabled={pending}>{pending ? "Saving…" : "Save changes"}</Button>
        {msg ? <span className={cn("text-sm", msg.ok ? "text-safe" : "text-danger")} role="status">{msg.text}</span> : <span className="text-sm text-muted">Changes apply after you save.</span>}
      </div>
    </div>
  );
}

function Section({ title, id, children }: { title: string; id?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-lg border border-rule bg-paper">
      <h2 className="border-b border-rule px-5 py-3 text-[15px] font-semibold">{title}</h2>
      <div className="p-5">{children}</div>
    </section>
  );
}
