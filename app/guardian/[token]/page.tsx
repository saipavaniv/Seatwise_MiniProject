import { guardianDecision } from "@/app/actions/guardian";
import { Logo } from "@/components/layout/logo";
import { Button } from "@/components/ui/button";
import { db } from "@/lib/db";

export const metadata = { title: "Guardian approval", robots: { index: false } };

export default async function Guardian({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ approved?: string }> }) {
  const { token } = await params;
  const { approved } = await searchParams;
  const sp = token === "done" || token === "invalid" ? null : await db.studentProfile.findUnique({ where: { guardianToken: token }, include: { user: { select: { name: true } } } });
  return (
    <div className="min-h-dvh bg-wash">
      <header className="border-b border-rule bg-paper"><div className="mx-auto flex h-14 max-w-2xl items-center px-6"><Logo /></div></header>
      <main className="mx-auto max-w-2xl px-6 py-12">
        {token === "done" ? (
          <div className="rounded-lg border border-rule bg-paper p-8">
            <h1 className="display text-[28px] font-medium">{approved === "1" ? "Thank you. Approval recorded." : "Recorded. The profile stays hidden."}</h1>
            <p className="mt-2 text-sm text-muted">You can change this later by writing to the student&apos;s account email or to Seatwise support.</p>
          </div>
        ) : !sp ? (
          <div className="rounded-lg border border-rule bg-paper p-8"><h1 className="text-2xl font-semibold">This link is no longer valid</h1><p className="mt-2 text-sm text-muted">It may already have been used. Ask the student to send a new one.</p></div>
        ) : (
          <div className="rounded-lg border border-rule bg-paper p-8">
            <div className="eyebrow">Parent or guardian approval</div>
            <h1 className="mt-3 display text-[28px] font-medium">{sp.user.name ?? "Your child"} would like colleges to be able to reach them</h1>
            <div className="mt-4 space-y-3 text-sm leading-relaxed text-ink-2">
              <p>Seatwise matches students&apos; JEE ranks and marks with official admission data. If you approve:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>Verified colleges can see an <strong>anonymous</strong> summary: rank band, marks band, preferred courses and home state.</li>
                <li>Colleges can send offers. Contact details are shared <strong>only</strong> if {sp.user.name?.split(" ")[0] ?? "the student"} accepts an offer and chooses which details to share.</li>
                <li>Seatwise may use the pages they view on Seatwise to order suggestions. No advertising, nothing sold or shared outside these steps.</li>
                <li>You or the student can withdraw at any time.</li>
              </ul>
            </div>
            <div className="mt-6 flex gap-2">
              <form action={guardianDecision.bind(null, token, true)}><Button type="submit">I approve</Button></form>
              <form action={guardianDecision.bind(null, token, false)}><Button type="submit" variant="secondary">I do not approve</Button></form>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
