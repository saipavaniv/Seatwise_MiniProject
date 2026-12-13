import "server-only";

import { courseBySlug } from "@/lib/courses";
import { db } from "@/lib/db";
import type { Prisma } from "@/lib/generated/prisma/client";
import { nameSearch } from "@/lib/utils";

/**
 * Colleges to look at for any course, from the AISHE directory. AISHE lists institutions, not their courses, so for
 * courses outside JoSAA we match the course's keywords against the college's name, and say so on the page.
 * Ordered by NIRF rank, then by how long the institution has existed.
 */
export type ExploreFilter = { courses?: string[]; states?: string[]; ownership?: string | null; q?: string | null };

export function ownershipWhere(o: string | null | undefined): Prisma.InstitutionWhereInput {
  if (o === "government") return { ownership: { in: ["government", "aided"] } };
  if (o === "private") return { ownership: "private" };
  return {};
}

export function exploreWhere(f: ExploreFilter): Prisma.InstitutionWhereInput {
  const words = [...new Set((f.courses ?? []).flatMap((c) => courseBySlug(c)?.keywords ?? []))];
  const and: Prisma.InstitutionWhereInput[] = [ownershipWhere(f.ownership), { isDemo: false }];
  if (f.states?.length) and.push({ state: { in: f.states } });
  if (words.length) and.push({ OR: words.flatMap((w) => [{ name: { contains: w, mode: "insensitive" as const } }, { aisheName: { contains: w, mode: "insensitive" as const } }]) });
  if (f.q) and.push(...nameSearch(f.q, ["name", "aisheName", "city", "district"]));
  return { AND: and };
}

export async function exploreColleges(f: ExploreFilter, take = 12) {
  return db.institution.findMany({
    where: exploreWhere(f),
    orderBy: [{ nirfRank: { sort: "asc", nulls: "last" } }, { josaaType: { sort: "asc", nulls: "last" } }, { yearEstablished: { sort: "asc", nulls: "last" } }],
    take,
    select: { id: true, slug: true, name: true, city: true, district: true, state: true, ownership: true, nirfRank: true, nirfYear: true, josaaType: true, onSeatwise: true, category: true },
  });
}
