import "server-only";

import { unstable_cache } from "next/cache";

import { db } from "@/lib/db";
import type { ExamEvent, ExamLite } from "@/lib/exams";

/** Every exam, cached for an hour. Admin edits call revalidateTag("exams"). */
export const examCatalog = unstable_cache(
  async (): Promise<ExamLite[]> => {
    const rows = await db.exam.findMany({ orderBy: { name: "asc" } });
    return rows.map((r) => ({
      id: r.id, name: r.name, full: r.full, scope: r.scope, homeState: r.homeState, website: r.website, streams: r.streams, courses: r.courses,
      summary: r.summary, minGeneral: r.minGeneral, minReserved: r.minReserved, reservedFor: r.reservedFor, marksBasis: r.marksBasis,
      marksNote: r.marksNote, scoreKind: r.scoreKind, scoreLabel: r.scoreLabel, scoreMax: r.scoreMax, predicts: r.predicts,
      events: r.events as unknown as ExamEvent[], verifiedAt: r.verifiedAt.toISOString(),
    }));
  },
  ["exam-catalog-v1"],
  { revalidate: 3600, tags: ["exams"] },
);
