import type { Metadata } from "next";
import Link from "next/link";

import { COURSE_GROUPS, coursesFor, STREAMS } from "@/lib/courses";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Courses after Class 12: what you study and how to get in",
  description: "Plain guides to 22 courses after Class 12: engineering, medicine, pharmacy, law, design, commerce, arts and more. What you study, who it suits, the exams that lead there and where it goes.",
};

export default async function Courses({ searchParams }: { searchParams: Promise<{ stream?: string }> }) {
  const { stream } = await searchParams;
  const list = coursesFor(STREAMS.some((s) => s.key === stream) ? (stream as never) : null);
  return (
    <div className="mx-auto max-w-6xl px-6 py-10">
      <div className="eyebrow">Courses</div>
      <h1 className="mt-2 display text-[30px] font-medium">What can you study after Class 12?</h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">Short, plain guides: what each course is, what you will study, who it suits, which exams lead there, and where it goes. Pick your stream to see what is open to you.</p>
      <div className="mt-5 flex flex-wrap gap-2 text-sm">
        <Link href="/courses" className={cn("rounded-md border px-3 py-1.5", !stream ? "border-ink bg-ink text-white" : "border-rule-strong hover:border-ink")}>All</Link>
        {STREAMS.map((s) => <Link key={s.key} href={`/courses?stream=${s.key}`} className={cn("rounded-md border px-3 py-1.5", stream === s.key ? "border-ink bg-ink text-white" : "border-rule-strong hover:border-ink")}>{s.label}</Link>)}
      </div>
      <div className="mt-8 space-y-10">
        {COURSE_GROUPS.map((g) => {
          const items = list.filter((c) => c.group === g);
          if (!items.length) return null;
          return (
            <section key={g}>
              <h2 className="mb-3 text-lg font-semibold">{g}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((c) => (
                  <Link key={c.slug} href={`/courses/${c.slug}`} className="group rounded-lg border border-rule bg-paper p-4 transition-colors hover:border-ink">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-medium group-hover:text-brand">{c.name}</span>
                      <span className="shrink-0 font-mono text-[11px] text-subtle">{c.years}</span>
                    </div>
                    <div className="mt-0.5 text-xs text-muted">{c.degree}</div>
                    <p className="mt-2 text-sm leading-relaxed text-ink-2">{c.about}</p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
