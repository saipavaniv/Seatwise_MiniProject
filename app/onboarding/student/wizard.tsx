"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { completeOnboarding, type OnboardingInput } from "@/app/actions/student";
import { ChipToggle, ExamPicker, Segmented, type ExamPick, type JeeExtras } from "@/components/student/exam-picker";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ABOUT_MAX } from "@/lib/about";
import { COURSE_GROUPS, coursesFor, STREAMS, type Stream } from "@/lib/courses";
import type { ExamLite } from "@/lib/exams";
import { cn } from "@/lib/utils";

const STEPS = ["Marks", "Exams", "Courses", "Visibility"] as const;

export function Wizard({ catalog, states, guessedCourses, guessedStates, firstName, thisYear, boardYear }: { catalog: ExamLite[]; states: string[]; guessedCourses: string[]; guessedStates: string[]; firstName: string | null; thisYear: number; boardYear: number }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(0);
  const [m, setM] = useState({ class12Status: "appearing" as "appearing" | "passed", class12Percent: undefined as number | undefined, stream: null as Stream | null, category: "OPEN" as OnboardingInput["category"], homeState: "" });
  const [exams, setExams] = useState<ExamPick[]>([]);
  const [jee, setJee] = useState<JeeExtras>({ gender: "Neutral" });
  const [courses, setCourses] = useState<string[]>(guessedCourses);
  const [prefStates, setPrefStates] = useState<string[]>(guessedStates);
  const [ownershipPref, setOwnership] = useState<"any" | "government" | "private">("any");
  const [v, setV] = useState({ discoverable: true, birthYear: thisYear - 17, guardianName: "", guardianEmail: "", phone: "", aboutMe: "" });
  const isMinor = thisYear - v.birthYear < 18;

  function next() {
    setError(null);
    if (step === 0) {
      if (!m.stream) return setError("Choose your stream.");
      if (!m.homeState) return setError("Choose your home state.");
      if (m.class12Percent != null && (m.class12Percent < 0 || m.class12Percent > 100)) return setError("Percentage must be between 0 and 100.");
      // Drop courses that do not fit a changed stream.
      setCourses((c) => c.filter((s) => coursesFor(m.stream).some((x) => x.slug === s)));
      setExams((e) => e.filter((x) => catalog.find((c) => c.id === x.examId)?.streams.includes(m.stream!)));
      if (!prefStates.length) setPrefStates([m.homeState]);
    }
    if (step === 1 && exams.some((e) => e.status === "result" && e.score == null)) return setError("Add your result, or switch it back to ‘Written’.");
    if (step === 2 && !courses.length) return setError("Pick at least one course. You can change it later.");
    setStep((s) => s + 1);
  }

  function finish(discoverable = v.discoverable) {
    setError(null);
    if (isMinor && discoverable && !v.guardianEmail) return setError("Add your parent or guardian's email, or choose ‘Not now’.");
    const payload: OnboardingInput = {
      class12Status: m.class12Status, class12Percent: m.class12Percent, stream: m.stream!, category: m.category, gender: jee.gender, homeState: m.homeState,
      exams: exams.map((e) => ({ examId: e.examId, status: e.status, score: e.score })), jeeMainPercentile: jee.jeeMainPercentile, categoryRank: jee.categoryRank,
      courses, states: prefStates, ownershipPref, birthYear: v.birthYear, phone: v.phone, guardianName: v.guardianName || undefined, guardianEmail: v.guardianEmail, discoverable, aboutMe: v.aboutMe,
    };
    start(async () => {
      const r = await completeOnboarding(payload);
      if (!r.ok) setError(r.error);
      else router.push("/me?welcome=1");
    });
  }

  const courseList = coursesFor(m.stream);

  return (
    <div>
      <ol className="flex items-center gap-2" aria-label="Progress">
        {STEPS.map((s, i) => (
          <li key={s} className="flex flex-1 items-center gap-2">
            <span className={cn("grid size-7 shrink-0 place-items-center rounded-full text-xs font-semibold", i < step ? "bg-teal text-white" : i === step ? "bg-brand text-white" : "bg-wash-2 text-muted")}>{i < step ? "✓" : i + 1}</span>
            <span className={cn("hidden text-sm sm:inline", i === step ? "font-medium" : "text-muted")}>{s}</span>
            {i < STEPS.length - 1 ? <span className="h-px flex-1 bg-rule" /> : null}
          </li>
        ))}
      </ol>

      <div className="mt-6 rounded-xl border border-rule bg-paper p-6 md:p-8">
        {step === 0 && (
          <Q title={`${firstName ? `${firstName}, let's` : "Let's"} start with your marks`} sub="Every college in India looks at Class 12 marks first, whatever exam it uses.">
            <div className="space-y-5">
              <div>
                <div className="mb-2 text-[13px] font-medium">Class 12</div>
                <Segmented value={m.class12Status} onChange={(x) => setM({ ...m, class12Status: x })} options={[["appearing", `Writing boards in ${boardYear}`], ["passed", "Already passed"]] as const} />
              </div>
              <div className="grid gap-4 md:grid-cols-3">
                <Field label={m.class12Status === "appearing" ? "Expected percentage" : "Percentage"} hint={m.class12Status === "appearing" ? "Your best guess; update it when results are out" : "As on your marksheet"}>
                  <Input type="number" inputMode="decimal" step="0.1" min={0} max={100} value={m.class12Percent ?? ""} onChange={(e) => setM({ ...m, class12Percent: e.target.value === "" ? undefined : Number(e.target.value) })} />
                </Field>
                <Field label="Home state">
                  <Select value={m.homeState} onChange={(e) => setM({ ...m, homeState: e.target.value })}>
                    <option value="">Select</option>
                    {states.map((s) => <option key={s}>{s}</option>)}
                  </Select>
                </Field>
                <Field label="Category" hint="Reserved categories get relaxed marks rules">
                  <Select value={m.category} onChange={(e) => setM({ ...m, category: e.target.value as OnboardingInput["category"] })}>
                    {[["OPEN", "General"], ["EWS", "EWS"], ["OBC-NCL", "OBC (non-creamy)"], ["SC", "SC"], ["ST", "ST"]].map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                  </Select>
                </Field>
              </div>
              <div>
                <div className="mb-2 text-[13px] font-medium">Your stream</div>
                <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-6">
                  {STREAMS.map((s) => (
                    <button key={s.key} type="button" onClick={() => setM({ ...m, stream: s.key })} aria-pressed={m.stream === s.key} className={cn("rounded-lg border p-3 text-left transition-colors", m.stream === s.key ? "border-brand ring-1 ring-brand" : "border-rule-strong hover:border-ink")}>
                      <div className="text-sm font-medium">{s.label}</div>
                      <div className="mt-0.5 text-[11px] text-muted">{s.hint}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </Q>
        )}

        {step === 1 && (
          <Q title="Which entrance exams are you writing?" sub="Pick any. We track their dates and check your marks against each one's rule. Only exams open to your stream are shown.">
            <ExamPicker catalog={catalog} value={exams} onChange={setExams} stream={m.stream} category={m.category} class12Percent={m.class12Percent} homeState={m.homeState} jee={jee} onJee={(p) => setJee((j) => ({ ...j, ...p }))} />
          </Q>
        )}

        {step === 2 && (
          <Q title="What would you like to study?" sub="Pick up to eight. This decides which colleges we show you and which colleges can find you.">
            <div className="space-y-4">
              {COURSE_GROUPS.map((g) => {
                const list = courseList.filter((c) => c.group === g);
                if (!list.length) return null;
                return (
                  <div key={g}>
                    <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-subtle">{g}</div>
                    <div className="flex flex-wrap gap-2">
                      {list.map((c) => (
                        <ChipToggle key={c.slug} on={courses.includes(c.slug)} sub={courses[0] === c.slug ? "Main choice" : c.degree} onClick={() => setCourses((x) => (x.includes(c.slug) ? x.filter((y) => y !== c.slug) : [...x, c.slug].slice(0, 8)))}>{c.name}</ChipToggle>
                      ))}
                    </div>
                  </div>
                );
              })}
              {new Set(courses.map((c) => courseList.find((x) => x.slug === c)?.group)).size > 1 ? (
                <p className="rounded-md bg-wash px-3 py-2 text-xs text-ink-2">
                  You picked courses from different fields. That is fine: your first pick is your main choice, and your home page shows colleges for each course separately, one tab per course.
                </p>
              ) : null}
              <div className="grid gap-5 border-t border-rule pt-5 md:grid-cols-[1fr_auto]">
                <div>
                  <div className="mb-2 text-[13px] font-medium">States you would study in</div>
                  <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                    {states.map((s) => <ChipToggle key={s} on={prefStates.includes(s)} onClick={() => setPrefStates((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s].slice(0, 8)))}>{s}</ChipToggle>)}
                  </div>
                </div>
                <div>
                  <div className="mb-2 text-[13px] font-medium">College type</div>
                  <Segmented value={ownershipPref} onChange={setOwnership} options={[["any", "Either"], ["government", "Government"], ["private", "Private"]] as const} />
                </div>
              </div>
            </div>
          </Q>
        )}

        {step === 3 && (
          <Q title="Should colleges be able to find you?" sub="This is how Seatwise works. Nothing about you is shared until you say yes to a specific college.">
            <ol className="mb-6 grid gap-3 md:grid-cols-3">
              {[
                ["They see a summary", "Your marks band, exams, courses and home state. Never your name, phone or email."],
                ["They send an offer", "A short note: the course, any scholarship, and why they picked you."],
                ["You decide", "Accept and choose what to share, or ignore it. You can withdraw any time."],
              ].map(([t, b], i) => (
                <li key={t} className="rounded-lg bg-wash p-4">
                  <div className="font-mono text-xs text-brand">0{i + 1}</div>
                  <div className="mt-1 text-sm font-medium">{t}</div>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{b}</p>
                </li>
              ))}
            </ol>
            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Year of birth" hint="Under 18? A parent approves first">
                <Select value={v.birthYear} onChange={(e) => setV({ ...v, birthYear: Number(e.target.value) })}>
                  {Array.from({ length: 14 }, (_, i) => thisYear - 14 - i).map((y) => <option key={y}>{y}</option>)}
                </Select>
              </Field>
              <Field label="Mobile (optional)" hint="Hidden until you choose to share it">
                <Input inputMode="numeric" maxLength={10} placeholder="10 digits" value={v.phone} onChange={(e) => setV({ ...v, phone: e.target.value.replace(/\D/g, "") })} />
              </Field>
              {isMinor ? (
                <Field label="Parent or guardian's email" hint="We email them a one-click approval">
                  <Input type="email" value={v.guardianEmail} onChange={(e) => setV({ ...v, guardianEmail: e.target.value })} />
                </Field>
              ) : null}
            </div>
            <Field label="About me (optional)" hint={`What you enjoy, what you are good at, what you hope to do. Colleges read this before they see your marks band, so it helps even if your marks are modest. No phone, email or links. ${v.aboutMe.length}/${ABOUT_MAX}`} className="mt-4">
              <Textarea rows={3} maxLength={ABOUT_MAX} value={v.aboutMe} onChange={(e) => setV({ ...v, aboutMe: e.target.value })} placeholder="I build small apps in Python and led my school's science club. I want to work on software for farmers." />
            </Field>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button onClick={() => finish(true)} disabled={pending} size="lg">{pending ? "Saving…" : "Yes, let colleges find me"}</Button>
              <Button onClick={() => finish(false)} disabled={pending} variant="secondary" size="lg">Not now, just explore</Button>
            </div>
          </Q>
        )}

        {error ? <p className="mt-4 rounded-md border border-danger/30 bg-danger-wash px-3 py-2 text-sm text-danger" role="alert">{error}</p> : null}

        {step < 3 ? (
          <div className="mt-7 flex items-center justify-between border-t border-rule pt-5">
            <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} className={cn("text-sm text-muted hover:text-ink", step === 0 && "invisible")}>Back</button>
            <Button onClick={next}>{step === 1 && !exams.length ? "Skip, no exams" : "Continue"}</Button>
          </div>
        ) : (
          <button type="button" onClick={() => setStep(2)} className="mt-5 text-sm text-muted hover:text-ink">Back</button>
        )}
      </div>
      <p className="mt-3 text-center text-xs text-subtle">About two minutes. You can change everything later.</p>
    </div>
  );
}

function Q({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <div>
      <h1 className="display text-[26px] font-medium leading-snug">{title}</h1>
      {sub ? <p className="mt-1.5 mb-6 text-sm text-muted">{sub}</p> : <div className="mb-6" />}
      {children}
    </div>
  );
}
