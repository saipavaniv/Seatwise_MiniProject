import { redirect } from "next/navigation";
import Link from "next/link";

import { deleteMyAccount, updateVisibility } from "@/app/actions/student";
import { CookieSettingsLink } from "@/components/layout/cookie-settings-link";
import { ContactsList } from "@/components/student/contacts-list";
import { Notice, PageHeader, Panel } from "@/components/ui/bits";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/field";
import { requireRole } from "@/lib/auth/guards";
import { db } from "@/lib/db";
import { SHARE_FIELDS } from "@/lib/student";

export default async function Privacy({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const user = await requireRole("student", "/me/privacy");
  const q = await searchParams;
  const sp = await db.studentProfile.findUnique({ where: { userId: user.id } });
  if (!sp?.onboardedAt) redirect("/onboarding/student");
  const [events, unlocks] = await Promise.all([db.intentEvent.count({ where: { userId: user.id } }), db.unlock.count({ where: { studentId: user.id } })]);
  const blocked = sp.isMinor && !sp.guardianApprovedAt;
  return (
    <div className="max-w-4xl space-y-6">
      <PageHeader eyebrow="Privacy" title="You decide who reaches you" description="Who can find you, what they can see, and every college that has your details." />
      {q.saved ? <Notice tone="safe">Saved.</Notice> : null}
      {q.error === "guardian" || blocked ? <Notice tone="accent" title="Guardian approval needed">Because you are under 18, colleges can find you only after your parent or guardian approves.</Notice> : null}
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
