"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";

import { sendOffers, unlockContacts } from "@/app/actions/desk";
import { Tag } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { cn, fmtInr } from "@/lib/utils";
import { acceptProbability, type OfferFeatures, type Weights } from "@/lib/yield";

export type MatchRow = {
  id: string; code: string; rankBand: string; marksBand: string; homeState: string | null; courses: string[]; budget: string; budgetInr: number | null;
  scholarship: boolean; score: number | null; evidence: string; interest: string | null; best: { programmeId: string; branch: string; chance: number } | null;
  openProfile: boolean; status: string | null; walletPressure: number; rank: number | null;
  exams: string[]; wants: string[]; stream: string | null; marksExpected: boolean;
  aboutMe: string | null; savedUs: boolean;
};

export function MatchesTable({ rows, programmes, balance, institutionType, institutionState, approved, model, answered, minOffers }: {
  rows: MatchRow[]; programmes: { id: string; branch: string; fee: number | null; closing: number | null }[]; balance: number; institutionType: string | null; institutionState: string; approved: boolean;
  model: Weights | null; answered: number; minOffers: number;
}) {
  const router = useRouter();
  const [sel, setSel] = useState<string[]>([]);
  const [composer, setComposer] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [limit, setLimit] = useState(40);
  const selected = rows.filter((r) => sel.includes(r.id));
  const openSel = selected.filter((r) => r.openProfile && r.status !== "unlocked");
  const toggle = (id: string) => setSel((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id].slice(0, 50)));

  return (
    <div>
      <div className="sticky top-14 z-20 -mx-1 mb-3 flex flex-wrap items-center gap-2 rounded-lg border border-rule bg-paper px-3 py-2">
        <span className="text-sm"><span className="num font-semibold">{sel.length}</span> selected</span>
        {sel.length ? <button className="text-xs text-muted underline" onClick={() => setSel([])}>clear</button> : null}
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-muted">Balance <span className="num font-semibold text-ink">{balance}</span> credits</span>
          <Button size="sm" variant="secondary" disabled={!approved || !openSel.length || pending}
            onClick={() => start(async () => {
              const r = await unlockContacts({ openStudentIds: openSel.map((s) => s.id) });
              setMsg(r.ok ? `Opened ${r.unlocked} contact(s). They are in Contacts, and each student has been told.` : r.error);
              if (r.ok) { setSel([]); router.refresh(); }
            })}>
            Unlock {openSel.length || ""} open profile{openSel.length === 1 ? "" : "s"} · {openSel.length} credit{openSel.length === 1 ? "" : "s"}
          </Button>
          <Button size="sm" disabled={!approved || !sel.length} onClick={() => setComposer(true)}>Shortlist or offer {sel.length ? `(${sel.length})` : ""}</Button>
        </div>
      </div>
      {msg ? <div className="mb-3 rounded-md border border-rule bg-wash px-3 py-2 text-sm">{msg} {msg.includes("credits") ? <Link href="/desk/credits" className="link">Buy credits</Link> : null}</div> : null}

      <div className="overflow-x-auto rounded-lg border border-rule bg-paper">
        <table className="w-full text-sm">
          <thead>
            <tr className="bg-night text-left text-xs text-cream/70">
              <th className="w-8 px-3 py-2"><input type="checkbox" aria-label="Select the first 50 students" className="accent-[var(--brand)]" checked={sel.length > 0 && sel.length === Math.min(50, rows.length)} onChange={(e) => setSel(e.target.checked ? rows.slice(0, 50).map((r) => r.id) : [])} /></th>
              <th className="px-3 py-2 font-medium">Student</th>
              <th className="px-3 py-2 font-medium">Exams</th>
              <th className="px-3 py-2 font-medium">Class 12</th>
              <th className="px-3 py-2 font-medium">Wants</th>
              <th className="px-3 py-2 font-medium">Budget</th>
              <th className="px-3 py-2 font-medium text-right">Score</th>
              <th className="px-3 py-2 font-medium">Fit with you</th>
              <th className="px-3 py-2 font-medium">Interest</th>
              <th className="px-3 py-2 font-medium">Status</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, limit).map((r) => (
              <tr key={r.id} className={cn("border-t border-rule", sel.includes(r.id) && "bg-accent-wash/60")}>
                <td className="px-3 py-2.5"><input type="checkbox" aria-label={`Select student ${r.code}`} className="accent-[var(--brand)]" checked={sel.includes(r.id)} onChange={() => toggle(r.id)} /></td>
                <td className="px-3 py-2.5 whitespace-nowrap">
                  <span className="font-mono text-xs">{r.code}</span>
                  <div className="text-xs text-muted">{r.homeState ?? "—"}</div>
                  {r.aboutMe ? <p className="mt-1 line-clamp-3 max-w-[240px] whitespace-normal text-[11px] italic leading-snug text-ink-2" title={r.aboutMe}>“{r.aboutMe}”</p> : null}
                </td>
                <td className="px-3 py-2.5 text-xs">
                  {r.rank ? <div className="num whitespace-nowrap text-sm">JEE {r.rankBand}</div> : null}
                  <div className="max-w-[180px] text-muted">{r.exams.join(", ") || "No exam yet"}</div>
                  <div className="text-[11px] text-subtle">{r.evidence}</div>
                </td>
                <td className="num px-3 py-2.5 whitespace-nowrap">{r.marksBand}{r.marksExpected ? <div className="text-[11px] text-subtle">expected</div> : null}{r.stream ? <div className="text-[11px] text-subtle">{r.stream}</div> : null}</td>
                <td className="px-3 py-2.5 text-xs">{(r.wants.length ? r.wants : r.courses).join(", ") || "—"}{r.scholarship ? <div><Tag tone="accent" className="mt-1">Needs scholarship</Tag></div> : null}</td>
                <td className="px-3 py-2.5 text-xs whitespace-nowrap">{r.budget}</td>
                <td className="num px-3 py-2.5 text-right font-semibold">{r.score ?? "—"}</td>
                <td className="px-3 py-2.5 text-xs">{r.best ? (
                  <div className="flex items-center gap-2">
                    <span className="h-1.5 w-12 shrink-0 overflow-hidden rounded-full bg-wash-2"><span className={cn("block h-full rounded-full", r.best.chance >= 0.8 ? "bg-safe" : r.best.chance >= 0.4 ? "bg-accent" : "bg-reach")} style={{ width: `${Math.round(r.best.chance * 100)}%` }} /></span>
                    <span><span className="num font-semibold">{Math.round(r.best.chance * 100)}%</span> <span className="text-muted">{r.best.branch}</span></span>
                  </div>
                ) : <span className="text-subtle">—</span>}</td>
                <td className="px-3 py-2.5 text-xs">{r.savedUs ? <Tag tone="safe">Saved you</Tag> : null}{r.interest ? <Tag tone={r.interest === "High" ? "safe" : "neutral"} className={r.savedUs ? "ml-1" : ""}>{r.interest}</Tag> : r.savedUs ? null : <span className="text-subtle">—</span>}</td>
                <td className="px-3 py-2.5 text-xs whitespace-nowrap">{r.status ? <Tag tone={r.status === "unlocked" ? "safe" : "info"}>{r.status}</Tag> : r.openProfile ? <Tag tone="accent">Open profile</Tag> : <span className="text-subtle">Ask via offer</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <div className="px-4 py-10 text-center text-sm text-muted">No students match these filters.</div> : null}
        {rows.length > limit ? (
          <button onClick={() => setLimit((l) => l + 40)} className="w-full border-t border-rule bg-cream py-2.5 text-sm hover:bg-wash">Show 40 more of {rows.length - limit}</button>
        ) : null}
      </div>

      {composer ? (
        <Composer
          students={selected} programmes={programmes} institutionType={institutionType} institutionState={institutionState} model={model} answered={answered} minOffers={minOffers}
          onClose={() => setComposer(false)}
          onSent={(t) => { setComposer(false); setMsg(t); setSel([]); router.refresh(); }}
        />
      ) : null}
    </div>
  );
}

function Composer({ students, programmes, institutionType, institutionState, model, answered, minOffers, onClose, onSent }: {
  students: MatchRow[]; programmes: { id: string; branch: string; fee: number | null; closing: number | null }[]; institutionType: string | null; institutionState: string;
  model: Weights | null; answered: number; minOffers: number; onClose: () => void; onSent: (msg: string) => void;
}) {
  const [kind, setKind] = useState<"OFFER" | "INVITE">("INVITE");
  const [programmeId, setProgrammeId] = useState(students[0]?.best?.programmeId ?? programmes[0]?.id ?? "");
  const prog = programmes.find((p) => p.id === programmeId);
  const [scholarship, setScholarship] = useState(25000);
  const [fee, setFee] = useState<number | "">(prog?.fee ?? "");
  const [days, setDays] = useState(14);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const estimate = useMemo(() => {
    if (!students.length || !model) return null;
    const ps = students.map((s) => {
      const f: OfferFeatures = {
        institutionType, branchMatch: !!prog && s.courses.some((c) => prog.branch.toLowerCase().includes(c.split(" ")[0]!.toLowerCase())), homeState: s.homeState === institutionState,
        scholarshipInr: scholarship, netFeeInr: fee === "" ? null : fee, budgetInr: s.budgetInr, rank: s.rank, closingRank: prog?.closing ?? null,
      };
      return acceptProbability(model, f, s.walletPressure ? [Math.log(s.walletPressure)] : []);
    });
    return ps.reduce((a, b) => a + b, 0) / ps.length;
  }, [students, scholarship, fee, prog, institutionType, institutionState, model]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal>
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-lg border border-rule-strong bg-paper">
        <div className="flex items-center justify-between border-b border-rule px-5 py-3">
          <h2 className="font-semibold">{kind === "INVITE" ? "Shortlist" : "Offer to"} {students.length} student{students.length === 1 ? "" : "s"}</h2>
          <button onClick={onClose} className="text-sm text-muted hover:text-ink">Close</button>
        </div>
        <div className="grid gap-4 px-5 py-5 md:grid-cols-2">
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as "OFFER" | "INVITE")}>
              <option value="INVITE">Shortlist: we would like to know more about you</option>
              <option value="OFFER">Offer: seat, fee and scholarship</option>
            </Select>
          </Field>
          <Field label="Programme">
            <Select value={programmeId} onChange={(e) => { setProgrammeId(e.target.value); setFee(programmes.find((p) => p.id === e.target.value)?.fee ?? ""); }}>
              <option value="">Not specific</option>
              {programmes.map((p) => <option key={p.id} value={p.id}>{p.branch}</option>)}
            </Select>
          </Field>
          {kind === "OFFER" ? (
            <>
              <Field label={`Scholarship per year: ${fmtInr(scholarship)}`}>
                <input type="range" min={0} max={200000} step={5000} value={scholarship} onChange={(e) => setScholarship(Number(e.target.value))} className="mt-3 w-full accent-[var(--brand)]" />
              </Field>
              <Field label="Net fee per year after scholarship (₹)">
                <Input type="number" value={fee} onChange={(e) => setFee(e.target.value === "" ? "" : Number(e.target.value))} />
              </Field>
            </>
          ) : (
            <p className="rounded-md bg-wash px-3 py-2 text-xs leading-relaxed text-ink-2 md:col-span-2">
              The student sees: “<strong>Your college name</strong> would like to know more about you”, with your message. If they say yes, they choose what to share, and you open their details for one credit.
            </p>
          )}
          <Field label="Valid for">
            <Select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 14, 21, 30].map((d) => <option key={d} value={d}>{d} days</option>)}</Select>
          </Field>
          <div className="rounded-md border border-rule bg-wash px-4 py-3">
            <div className="text-xs text-muted">Predicted acceptance</div>
            <div className="num text-2xl font-semibold">{estimate == null ? "—" : `${Math.round(estimate * 100)}%`}</div>
            <div className="text-[11px] text-muted">
              {model
                ? `Average across selected students, given the offers already in their wallets. Learned from ${model.n} answered offers on Seatwise.`
                : `Appears once ${minOffers} offers on Seatwise have been answered (${answered} so far). No guesses before that.`}
            </div>
          </div>
          <Field label="Message to the student" className="md:col-span-2" hint="Say who you are, why this student, and what happens next. Students rate how helpful your contact was.">
            <Textarea value={message} onChange={(e) => setMessage(e.target.value)} rows={4} maxLength={1200} placeholder={kind === "INVITE" ? "We liked what you wrote about … Our … programme suits students who … We would like to tell you about admissions and scholarships." : "Our … programme closed at … last year. Your marks and interest in … fit well. With this scholarship your fee would be …"} />
          </Field>
        </div>
        {error ? <p className="mx-5 mb-3 rounded-md border border-danger/30 bg-danger-wash px-3 py-2 text-sm text-danger">{error}</p> : null}
        <div className="flex items-center justify-between border-t border-rule px-5 py-3">
          <span className="text-xs text-muted">Sending is free. You spend a credit only when a student accepts and you open their details.</span>
          <Button disabled={pending}
            onClick={() => start(async () => {
              const r = await sendOffers({ studentIds: students.map((s) => s.id), kind, programmeId: programmeId || undefined, scholarshipInr: kind === "OFFER" ? scholarship : 0, netFeeInr: kind === "OFFER" && fee !== "" ? fee : undefined, message, days });
              if (!r.ok) setError(r.error);
              else onSent(`${kind === "INVITE" ? "Shortlisted" : "Sent offers to"} ${r.sent} student(s).${r.skipped ? ` Skipped ${r.skipped}: ${r.reasons.join(", ")}.` : ""}`);
            })}>
            {pending ? "Sending…" : kind === "INVITE" ? "Shortlist" : "Send offer"}
          </Button>
        </div>
      </div>
    </div>
  );
}
