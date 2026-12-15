import { redirect } from "next/navigation";
import Link from "next/link";

import { deleteMyAccount, setGuardianEmail, updateVisibility } from "@/app/actions/student";
import { CookieSettingsLink } from "@/components/layout/cookie-settings-link";
import { ContactsList } from "@/components/student/contacts-list";
import { Notice, PageHeader, Panel } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input } from "@/components/ui/field";
import { requireRole } from "@/lib/auth/guards";
import { accessLog } from "@/lib/access-log";
import { db } from "@/lib/db";
import { maskEmail } from "@/lib/privacy";
import { fmtDate, fmtDateTime } from "@/lib/utils";
import { SHARE_FIELDS } from "@/lib/student";

export default async function Privacy({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireRole("student", "/me/privacy");
  const q = await searchParams;
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!sp?.onboardedAt) redirect("/onboarding/student");
  const [events, unlocks, log] = await Promise.all([db.intentEvent.count({ where: { userId: user.id } }), db.unlock.count({ where: { studentId: user.id } }), accessLog(user.id)]);
  const blocked = sp.isMinor && !sp.guardianApprovedAt;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader eyebrow="Privacy" title="You decide who reaches you" description="Who can find you, what they can see, and every college that has your details." />
      {q.saved ? <Notice tone="safe">Saved.</Notice> : null}
      {q.error === "guardian" || blocked ? <Notice tone="accent" title="Guardian approval needed">Because you are under 18, colleges can find you only after your parent or guardian approves.</Notice> : null}
      <Notice tone="safe" title="Your phone number is encrypted">Not even Seatwise staff can see it. It is decrypted only for a college you said yes to, after it opens your details, and every opening shows up in your access log below.</Notice>
      {sp.isMinor ? (
        <section id="guardian" className="scroll-mt-20">
          <Panel title="Parent or guardian">
            {sp.guardianApprovedAt ? (
              <p className="text-sm text-ink-2">Approved by {sp.guardianName ?? "your parent or guardian"} on {fmtDate(sp.guardianApprovedAt)}.</p>
            ) : (
              <form action={setGuardianEmail} className="space-y-3">
                <p className="text-sm text-ink-2">
                  {sp.guardianEmail ? (sp.guardianLinkSentAt ? <>An approval email went to <strong>{maskEmail(sp.guardianEmail)}</strong> on {fmtDateTime(sp.guardianLinkSentAt)}. The link is only for them and works for 14 days.</> : <>The approval email to <strong>{maskEmail(sp.guardianEmail)}</strong> has not been delivered yet.</>) : "Add your parent or guardian's email. We email them a link; only they can approve."}
                </p>
                {q.guardian === "sent" ? <Notice tone="safe">Sent to your parent or guardian.</Notice> : q.guardian === "unsent" ? <Notice tone="danger">We could not send the email. Check the address, or contact support.</Notice> : null}
                {q.guardianError ? <Notice tone="danger">{q.guardianError}</Notice> : null}
                <div className="grid gap-3 md:grid-cols-2">
                  <Field label="Their name (optional)"><Input name="guardianName" defaultValue={sp.guardianName ?? ""} maxLength={80} /></Field>
                  <Field label="Their email"><Input name="guardianEmail" type="email" required placeholder="parent@example.com" /></Field>
                </div>
                <Button type="submit" size="sm">{sp.guardianEmail ? "Send to this email" : "Send approval email"}</Button>
              </form>
            )}
          </Panel>
        </section>
      ) : null}
      <Panel title="Discovery">
        <form action={updateVisibility} className="space-y-4">
          <Checkbox name="discoverable" defaultChecked={sp.discoverable} disabled={blocked} label="Let colleges find my anonymous profile" hint="They see rank band, marks band, courses, home state and score band. Never your name or number." />
          <Checkbox name="autoShare" defaultChecked={sp.autoShare} disabled={blocked} label="Let verified colleges that match my preferences open my details without an offer" hint="You are notified every time. Withdraw within 48 hours and the college is refunded and loses access." />
          <div>
            <div className="mb-2 text-[13px] font-medium">Details I am willing to share when I agree</div>
            <div className="grid gap-2 md:grid-cols-2">
              {SHARE_FIELDS.map((f) => <Checkbox key={f.key} name="shareFields" value={f.key} label={f.label} defaultChecked={sp.shareFields.includes(f.key)} />)}
            </div>
          </div>
          <Button type="submit">Save settings</Button>
        </form>
      </Panel>
      <Panel title="Access log: who opened your data">
        {log.length === 0 ? (
          <p className="text-sm text-muted">Nobody has opened your personal details. Colleges see only your anonymous summary until you say yes.</p>
        ) : (
          <ol className="relative space-y-3 border-l border-rule pl-5">
            {log.map((e, i) => (
              <li key={i} className="relative text-sm">
                <span className={`absolute -left-[26px] top-1.5 size-2.5 rounded-full ${e.kind === "college" ? "bg-brand" : e.kind === "seatwise" ? "bg-accent" : "bg-teal"}`} aria-hidden />
                <span className="font-medium">{e.who}</span> {e.what}
                <div className="text-xs text-muted">{fmtDateTime(e.at)}</div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
      <section id="contacts" className="scroll-mt-20">
        <h2 className="mb-1 text-[15px] font-semibold">Who has my details</h2>
        <p className="mb-3 text-sm text-muted">Each line is a consent you gave. You are told when a college opens it, and you can withdraw any time. Withdraw within 48 hours of them opening it and they also get their credit back.</p>
        <ContactsList userId={user.id} />
      </section>
      <Panel title="Your data">
        <ul className="space-y-2 text-sm text-ink-2">
          <li><span className="num font-medium">{events}</span> browsing events linked to your account (personalisation). Change cookie choices: <CookieSettingsLink /></li>
          <li><span className="num font-medium">{unlocks}</span> times a college opened your details. <Link href="#contacts" className="link">See who</Link>.</li>
        </ul>
        <div className="mt-4 flex flex-wrap gap-2">
          <a href="/api/me/export" className="inline-flex h-9 items-center rounded-md border border-rule-strong px-3 text-sm hover:border-ink">Download my data (JSON)</a>
        </div>
      </Panel>
      <Panel title="Delete account">
        <p className="text-sm text-muted">Deletes your profile, records, offers, consents and browsing history. Colleges that already opened your details are told the consent ended. This cannot be undone.</p>
        <form action={deleteMyAccount} className="mt-3"><Button variant="danger" type="submit">Delete my account</Button></form>
      </Panel>
    </div>
  );
}
