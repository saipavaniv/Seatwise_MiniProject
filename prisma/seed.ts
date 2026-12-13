/**
 * Loads the public reference data from data/processed into Postgres.
 *   npm run db:seed
 * Sources: AISHE institution directory, NIRF Overall 2017–2025, JoSAA final-round cut-offs 2016–2024,
 * and the 2025 forecast band produced by ml/models/train_all.py. See docs/DATA.md.
 * Safe to run again: existing rows are kept (unique keys), new rows are added.
 */
import { readFileSync } from "node:fs";
import path from "node:path";

import { db, inBatches } from "./client";
import { int, num, readCsv, str } from "./csv";

const DIR = path.resolve(import.meta.dirname, "../data/processed");

async function main() {
  console.log("Seatwise seed: public reference data");

  const inst = readCsv(path.join(DIR, "institutions.csv"));
  await inBatches(inst, 2000, (chunk) =>
    db.institution.createMany({
      skipDuplicates: true,
      data: chunk.map((r) => ({
        aisheCode: r.aishe_code!,
        slug: r.slug!,
        name: r.name!,
        aisheName: str(r.aishe_name),
        category: r.institution_category || "College",
        state: r.state || "Unknown",
        district: str(r.district),
        city: str(r.city),
        urbanRural: str(r.urban_rural),
        collegeType: str(r.college_type),
        management: str(r.management),
        yearEstablished: int(r.year_established),
        website: str(r.website),
        universityCode: str(r.university_aishe_code),
        universityName: str(r.university_name),
        universityType: str(r.university_type),
        nirfRank: int(r.nirf_rank),
        nirfYear: int(r.nirf_year),
        nirfScore: num(r.nirf_score),
        nirfYearsRanked: int(r.nirf_years_ranked) ?? 0,
        josaaType: str(r.josaa_type),
        josaaName: str(r.josaa_name),
      })),
    }), "institutions");

  const idByCode = new Map((await db.institution.findMany({ select: { id: true, aisheCode: true } })).map((r) => [r.aisheCode, r.id]));

  const nirf = readCsv(path.join(DIR, "nirf.csv"));
  await inBatches(nirf, 1000, (chunk) =>
    db.nirfRank.createMany({
      skipDuplicates: true,
      data: chunk.map((r) => ({
        year: int(r.year)!, rank: int(r.nirf_rank)!, score: num(r.nirf_score) ?? 0, name: r.name!, city: str(r.city), state: str(r.state),
        aisheCode: str(r.aishe_code), nirfId: str(r.nirf_id), tlr: num(r.tlr), rpc: num(r.rpc), go: num(r.go), oi: num(r.oi), perception: num(r.pr),
        institutionId: r.aishe_code ? (idByCode.get(r.aishe_code) ?? null) : null,
      })),
    }), "NIRF ranks");

  const progs = readCsv(path.join(DIR, "programmes.csv"));
  await inBatches(progs, 1000, (chunk) =>
    db.programme.createMany({
      skipDuplicates: true,
      data: chunk
        .filter((r) => idByCode.has(r.aishe_code!))
        .map((r) => ({
          id: r.programme_id!, institutionId: idByCode.get(r.aishe_code!)!, name: r.program!, branch: r.branch!, degree: str(r.degree), degreeShort: str(r.degree_short),
          durationYears: int(r.duration_years), source: "josaa", firstYear: int(r.first_year), lastYear: int(r.last_year),
        })),
    }), "programmes");

  const cut = readCsv(path.join(DIR, "cutoffs.csv"));
  await inBatches(cut, 4000, (chunk) =>
    db.cutoff.createMany({
      skipDuplicates: true,
      data: chunk.map((r) => ({
        programmeId: r.programme_id!, year: int(r.year)!, round: int(r.round) ?? 0, quota: r.quota!, seatType: r.seat_type!, gender: r.gender!,
        openingRank: int(r.opening_rank), closingRank: int(r.closing_rank)!, source: r.source!,
      })),
    }), "JoSAA cut-offs");

  const fc = readCsv(path.join(DIR, "predictions_2025.csv"));
  await inBatches(fc, 4000, (chunk) =>
    db.forecast.createMany({
      skipDuplicates: true,
      data: chunk.map((r) => ({
        programmeId: r.programme_id!, year: 2025, quota: r.quota!, seatType: r.seat_type!, gender: r.gender!,
        lastClosing: int(r.last_closing)!, p10: int(r.p10)!, p50: int(r.p50)!, p90: int(r.p90)!, sigma: num(r.sigma)!,
        model: "naive centre + LightGBM quantile spread (k-calibrated)",
      })),
    }), "2025 forecasts");

  await deriveOwnership();
  const exams = await seedExams();

  const imports = [
    { id: "aishe", label: "AISHE institution directory", rows: inst.length, source: "aishe.gov.in via BrahmjotSingh0/aishe-institutions-list and sparsh0106/LLM-Data-Analyst", licence: "Government of India open data" },
    { id: "nirf", label: "NIRF Overall ranking 2017–2025", rows: nirf.length, source: "nirfindia.org via Krishnakd24/NIRF-Rankings-Trends-Variations-and-Insights", licence: "Government of India" },
    { id: "josaa", label: "JoSAA final-round opening and closing ranks 2016–2024", rows: cut.length, source: "josaa.nic.in OR-CR (2019–2024 via pardhavmaradani/josaa-sql-interface; 2016–2018 via seshaljain/josaa-scrape)", licence: "Government of India; MIT (scrapers)" },
    { id: "forecast", label: "2025 closing-rank bands (Seatwise model)", rows: fc.length, source: "ml/models/train_all.py", licence: "Derived" },
    { id: "exams", label: "Entrance exams: eligibility and dates", rows: exams, source: "Conducting bodies' notices (see each exam's sources)", licence: "Public information" },
  ];
  for (const d of imports) await db.datasetImport.upsert({ where: { id: d.id }, update: { ...d, importedAt: new Date() }, create: d });

  const counts = await Promise.all([db.institution.count(), db.nirfRank.count(), db.programme.count(), db.cutoff.count(), db.forecast.count()]);
  console.log(`Done. institutions ${counts[0]}, NIRF rows ${counts[1]}, programmes ${counts[2]}, cut-offs ${counts[3]}, forecasts ${counts[4]}`);
}

/**
 * Government / aided / private, from AISHE. Colleges carry a management type. Universities do not, so we use the
 * type their affiliated colleges report for them (e.g. "Deemed University-Private"). JoSAA institutes are public.
 */
async function deriveOwnership() {
  const GOV = `('State Public University','Central University','Institute of National Importance','Deemed University-Government','Institute under State Legislature Act')`;
  const AIDED = `('Deemed University-Government Aided')`;
  const PRIV = `('State Private University','Deemed University-Private')`;
  const n = await db.$executeRawUnsafe(`
    WITH utype AS (
      SELECT DISTINCT ON ("universityCode") "universityCode" AS code, "universityType" AS t
      FROM "Institution" WHERE "universityCode" IS NOT NULL AND "universityType" IS NOT NULL
      GROUP BY "universityCode", "universityType" ORDER BY "universityCode", count(*) DESC
    )
    UPDATE "Institution" i SET ownership = CASE
      WHEN i."josaaType" IS NOT NULL THEN 'government'
      WHEN i.management IN ('State Government','Central Government','Local Body') THEN 'government'
      WHEN i.management = 'Private Aided (Government Aided)' THEN 'aided'
      WHEN i.management = 'Private Un-Aided' THEN 'private'
      WHEN i.management = 'University' AND i."universityType" IN ${GOV} THEN 'government'
      WHEN i.management = 'University' AND i."universityType" IN ${AIDED} THEN 'aided'
      WHEN i.management = 'University' AND i."universityType" IN ${PRIV} THEN 'private'
      WHEN u.t IN ${GOV} THEN 'government'
      WHEN u.t IN ${AIDED} THEN 'aided'
      WHEN u.t IN ${PRIV} THEN 'private'
      ELSE NULL END
    FROM "Institution" j LEFT JOIN utype u ON u.code = j."aisheCode"
    WHERE j.id = i.id`);
  console.log(`  ownership derived for ${n.toLocaleString("en-IN")} institutions`);
}

type ExamJson = { id: string; events: unknown; [k: string]: unknown };

/** Exams from data/exams.json. A row an admin edited after the file's check date is left alone. */
async function seedExams() {
  const file = JSON.parse(readFileSync(path.resolve(import.meta.dirname, "../data/exams.json"), "utf8")) as { verifiedAt: string; exams: ExamJson[] };
  const verifiedAt = new Date(file.verifiedAt);
  for (const e of file.exams) {
    const data = {
      name: e.name as string, full: e.full as string, body: e.body as string, website: e.website as string, scope: e.scope as string,
      homeState: (e.homeState as string) ?? null, streams: e.streams as string[], courses: e.courses as string[], summary: e.summary as string,
      minGeneral: (e.minGeneral as number) ?? null, minReserved: (e.minReserved as number) ?? null, reservedFor: (e.reservedFor as string[]) ?? [],
      marksBasis: (e.marksBasis as string) ?? null, marksNote: (e.marksNote as string) ?? null, scoreKind: (e.scoreKind as string) ?? null,
      scoreLabel: (e.scoreLabel as string) ?? null, scoreMax: (e.scoreMax as number) ?? null, predicts: !!e.predicts,
      events: e.events as object, sources: e.sources as string[], verifiedAt,
    };
    const existing = await db.exam.findUnique({ where: { id: e.id }, select: { verifiedAt: true } });
    if (!existing) await db.exam.create({ data: { id: e.id, ...data } });
    else if (existing.verifiedAt <= verifiedAt) await db.exam.update({ where: { id: e.id }, data });
  }
  console.log(`  exams: ${file.exams.length}`);
  return file.exams.length;
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
