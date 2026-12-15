import { createHash } from "node:crypto";

import { config } from "dotenv";
import pg from "pg";

config({ quiet: true });

/** Test accounts all use this reserved domain, so teardown can find them and nothing is ever emailed. */
export const DOMAIN = "e2e.seatwise.invalid";
export const COOKIE = "authjs.session-token";
export const ids = { fresh: "e2e-fresh", guest: "e2e-guest", college: "e2e-college", admin: "e2e-admin", minor: "e2e-minor" } as const;
export const token = (id: string) => `e2e_${createHash("sha256").update(id).digest("hex").slice(0, 40)}`;
/** The anonymous code colleges see for a student (same rule as app/desk/students/page.tsx). */
export const studentCode = (id: string) => "SW-" + createHash("sha256").update(id).digest("hex").slice(0, 6).toUpperCase();

export function client() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const host = new URL(url).hostname;
  // Never write test accounts into a hosted database.
  if (!["localhost", "127.0.0.1", "::1", "db", "postgres"].includes(host)) throw new Error(`Refusing to run e2e tests against ${host}. Use a local database.`);
  return new pg.Client({ connectionString: url });
}

export async function q<T extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params: unknown[] = []) {
  const c = client();
  await c.connect();
  try {
    return (await c.query<T>(sql, params)).rows;
  } finally {
    await c.end();
  }
}

export async function demoIsOn() {
  return (await q<{ n: string }>(`select count(*) as n from "Institution" where "aisheCode" = 'DEMO-0001'`))[0]!.n !== "0";
}

export async function balance(aishe: string) {
  return Number((await q<{ b: string | null }>(`select sum(l.delta) as b from "CreditLedger" l join "Institution" i on i.id = l."institutionId" where i."aisheCode" = $1`, [aishe]))[0]!.b ?? 0);
}

export async function removeTestAccounts() {
  // Ledger rows are append-only in the app; test runs are the one place we tidy them, so demo balances stay stable.
  await q(`delete from "CreditLedger" where "refId" in (select c.id from "Consent" c where c."studentId" like 'e2e-%')`);
  await q(`delete from "CreditLedger" where "createdById" like 'e2e-%'`);
  await q(`delete from "CollegeWarning" where "issuedById" like 'e2e-%'`);
  await q(`update "Institution" set "offersPausedUntil" = null where "aisheCode" = 'DEMO-0001'`);
  await q(`delete from "User" where email like $1`, [`%@${DOMAIN}`]);
}
