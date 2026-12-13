export const dynamic = "force-dynamic";

import type { MetadataRoute } from "next";

import { siteUrl } from "@/lib/brand";
import { COURSES } from "@/lib/courses";
import { db } from "@/lib/db";

/** Public pages, exams, course guides, plus every NIRF-ranked or JoSAA institution (the pages with the most facts). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const colleges = await db.institution.findMany({ where: { isDemo: false, OR: [{ nirfRank: { not: null } }, { josaaType: { not: null } }, { onSeatwise: true }] }, select: { slug: true } });
  const fixed = ["", "/colleges", "/exams", "/courses", "/rank-check", "/rankings", "/cutoffs", "/for-colleges", "/methodology", "/privacy", "/terms"];
  return [
    ...fixed.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.7 })),
    ...COURSES.map((c) => ({ url: `${base}/courses/${c.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
    ...colleges.map((c) => ({ url: `${base}/colleges/${c.slug}`, changeFrequency: "monthly" as const, priority: 0.6 })),
  ];
}
