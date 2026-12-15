import { guardianDecision } from "@/app/actions/guardian";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/bits";
import { optionalUser } from "@/lib/auth/guards";
import { profileForGuardianToken } from "@/lib/guardian";

export const metadata = { title: "Guardian approval", robots: { index: false } };

export default async function Guardian({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ approved?: string; self?: string; missing?: string }> }) {
  const { token } = await params;
  const q = await searchParams;
  const sp = token === "done" || token === "invalid" ? null : await profileForGuardianToken(token);
  const viewer = sp ? await optionalUser() : null;
  const isStudent = !!sp && viewer?.id === sp.userId;
  const first = sp?.user.name?.split(" ")[0] ?? "the student";
  return (
    <div className="min-h-dvh bg-wash">
      <header className="border-b border-rule bg-paper"><div className="mx-auto flex h-14 max-w-2xl items-center px-6"><Logo /></div></header>
      <main className="mx-auto max-w-2xl px-6 py-12">
        {token === "done" ? (
          <div className="rounded-lg border border-rule bg-paper p-8">
            <h1 className="display text-[28px] font-medium">{q.approved === "1" ? "Thank you. Approval recorded." : "Recorded. The profile stays hidden."}</h1>
            <p className="mt-2 text-sm text-muted">You can change this later by writing to Seatwise support. The student was notified of your decision.</p>
          </div>
        ) : !sp ? (
          <div className="rounded-lg border border-rule bg-paper p-8"><h1 className="text-2xl font-semibold">This link is no longer valid</h1><p className="mt-2 text-sm text-muted">It may already have been used, or it is more than 14 days old. Ask the student to send a new one from their Seatwise account.</p></div>
        ) : isStudent || q.self ? (
          <div className="rounded-lg border border-rule bg-paper p-8">
            <div className="eyebrow">Parent or guardian approval</div>
            <h1 className="mt-3 display text-[28px] font-medium">This link is for your parent or guardian</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-2">You are signed in as the student. Only your parent or guardian can approve, from the email we sent them. Ask them to open it on their own phone or computer.</p>
          </div>
        ) : (
          <div className="rounded-lg border border-rule bg-paper p-8">
            <div className="eyebrow">Parent or guardian approval</div>
            <h1 className="mt-3 display text-[28px] font-medium">{sp.user.name ?? "Your child"} would like colleges to be able to reach them</h1>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-2">
              <p>Seatwise helps Class 12 students find the exams, courses and colleges their marks open up, using official government data. If you approve:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Verified colleges can see an <strong>anonymous</strong> summary: marks band, stream, exams, preferred courses and home state. Never a name or number.</li>
                <li>Colleges can shortlist or send offers. Contact details are shared <strong>only</strong> if {first} says yes and chooses what to share. Phone numbers are encrypted; not even Seatwise staff can see them.</li>
                <li>{first} can report any college that behaves badly, and can withdraw at any time.</li>
              </ul>
            </div>
            {q.missing ? <div className="mt-4"><Notice tone="danger">To approve, type your full name and tick the box.</Notice></div> : null}
            <form action={guardianDecision.bind(null, token)} className="mt-6 space-y-3">
              <label className="block text-sm font-medium" htmlFor="parentName">Your full name</label>
              <input id="parentName" name="parentName" autoComplete="name" className="h-10 w-full max-w-sm rounded-md border border-rule-strong bg-paper px-3 text-sm" />
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" className="mt-1 accent-[var(--brand)]" /> I am {first}&apos;s parent or legal guardian.</label>
              <div className="flex gap-2 pt-1">
                <Button type="submit" name="decision" value="approve">I approve</Button>
                <Button type="submit" name="decision" value="decline" variant="secondary">I do not approve</Button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
