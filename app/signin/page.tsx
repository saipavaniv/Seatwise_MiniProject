import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { signInWithGoogle } from "@/app/actions/auth";
import { Logo } from "@/components/layout/logo";
import { buttonClass } from "@/components/ui/button";
import { homeFor, optionalUser } from "@/lib/auth/guards";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default async function SignIn({ searchParams }: { searchParams: Promise<{ next?: string; intent?: string; error?: string }> }) {
  const { next, intent, error } = await searchParams;
  const user = await optionalUser();
  if (user) redirect(next ?? homeFor(user.role));
  const googleReady = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  const college = intent === "college";

  return (
    <div className="grid min-h-dvh md:grid-cols-[1fr_1fr]">
      <div className="flex flex-col px-8 py-8 md:px-16">
        <Logo />
        <div className="my-auto max-w-sm py-16">
          <div className="eyebrow">{college ? "Admissions teams" : "Students and parents"}</div>
          <h1 className="mt-3 display text-[30px] font-medium">{college ? "Sign in to the admissions desk" : "Sign in to Seatwise"}</h1>
          <p className="mt-2 text-sm text-muted leading-relaxed">
            {college
              ? "Use your official Google Workspace account. A Seatwise reviewer checks every college claim against the AISHE directory before it can contact students."
              : "We ask Google only for your name and email. Nothing is shared with colleges until you accept an offer and choose what to share."}
          </p>
          {error ? <p className="mt-4 rounded-md border border-danger/30 bg-danger-wash px-3 py-2 text-sm text-danger">Sign-in did not complete. Please try again.</p> : null}
          <form action={signInWithGoogle.bind(null, next)} className="mt-8">
            <button disabled={!googleReady} className={buttonClass("primary", "lg", "w-full")}>
              <svg viewBox="0 0 18 18" className="size-4" aria-hidden><path fill="#fff" d="M17.64 9.2c0-.64-.06-1.25-.16-1.84H9v3.48h4.84a4.14 4.14 0 0 1-1.8 2.72v2.26h2.92a8.78 8.78 0 0 0 2.68-6.62z"/><path fill="#fff" opacity=".8" d="M9 18c2.43 0 4.47-.8 5.96-2.18l-2.92-2.26c-.8.54-1.84.86-3.04.86-2.34 0-4.33-1.58-5.04-3.7H.96v2.33A9 9 0 0 0 9 18z"/><path fill="#fff" opacity=".6" d="M3.96 10.72A5.4 5.4 0 0 1 3.68 9c0-.6.1-1.18.28-1.72V4.95H.96A9 9 0 0 0 0 9c0 1.45.35 2.83.96 4.05l3-2.33z"/><path fill="#fff" opacity=".9" d="M9 3.58c1.32 0 2.5.45 3.44 1.35l2.58-2.58A9 9 0 0 0 .96 4.95l3 2.33C4.67 5.16 6.66 3.58 9 3.58z"/></svg>
              Continue with Google
            </button>
          </form>
          {!googleReady ? <p className="mt-2 text-xs text-muted">Google sign-in needs AUTH_GOOGLE_ID and AUTH_GOOGLE_SECRET in .env.</p> : null}
          <p className="mt-6 text-xs text-muted leading-relaxed">
            By continuing you agree to the <Link href="/terms" className="link">terms</Link> and <Link href="/privacy" className="link">privacy notice</Link>.
            {college ? null : " If you are under 18, a parent or guardian will be asked to approve before colleges can see your profile."}
          </p>
        </div>
      </div>
      <div className="hidden border-l border-rule bg-wash md:flex md:flex-col md:justify-center md:px-16">
        <div className="max-w-md">
          <div className="eyebrow">{college ? "What you get" : "What happens next"}</div>
          <ol className="mt-5 space-y-5">
            {(college
              ? [
                  ["Verified page", "Your AISHE-listed page, with NIRF and JoSAA facts and the fees and scholarships you add."],
                  ["Anonymous matches", "Students of every stream whose marks, exams and courses fit yours, with an optional About me."],
                  ["Pay per yes", "Shortlisting is free. One Connect Credit opens a student's details only after they say yes. Withdrawn within 48 hours? Credit back."],
                ]
              : [
                  ["Four short steps", "Marks and stream, exams, courses, and who can see you. About three minutes."],
                  ["Your next step", "Exams you can still take, colleges for each course, and a Plan B. JEE students also see their JoSAA chances."],
                  ["You decide", "Colleges can shortlist you. You choose who gets your details, and for how long."],
                ]
            ).map(([t, b], i) => (
              <li key={t} className="grid grid-cols-[28px_1fr] gap-3">
                <span className="num font-mono text-sm text-subtle">{String(i + 1).padStart(2, "0")}</span>
                <div>
                  <div className="font-medium">{t}</div>
                  <div className="mt-0.5 text-sm text-muted leading-relaxed">{b}</div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}
