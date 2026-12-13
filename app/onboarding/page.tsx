import { redirect } from "next/navigation";

import { chooseRole } from "@/app/actions/student";
import { homeFor, requireUser } from "@/lib/auth/guards";

export default async function Onboarding() {
  const user = await requireUser("/onboarding");
  if (user.role) redirect(homeFor(user.role));
  return (
    <div>
      <div className="eyebrow">Welcome{user.name ? `, ${user.name.split(" ")[0]}` : ""}</div>
      <h1 className="mt-3 display text-[30px] font-medium">Which describes you?</h1>
      <p className="mt-2 text-sm text-muted">This decides what you see. It cannot be changed later from this account.</p>
      <div className="mt-8 grid gap-3 md:grid-cols-2">
        {([
          ["student", "I am a student", "Or a parent helping one. Explore colleges and exams for your marks, and hear from colleges only if you want to."],
          ["institution", "I work at a college", "Admissions, outreach or a university office. Find students who fit your seats and make offers."],
        ] as const).map(([role, title, body]) => (
          <form key={role} action={chooseRole.bind(null, role)}>
            <button className="group h-full w-full rounded-lg border border-rule-strong bg-paper p-6 text-left hover:border-ink">
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold tracking-[-0.02em]">{title}</span>
                <span className="font-mono text-sm text-subtle group-hover:text-ink">→</span>
              </div>
              <p className="mt-2 text-sm text-muted leading-relaxed">{body}</p>
            </button>
          </form>
        ))}
      </div>
    </div>
  );
}
