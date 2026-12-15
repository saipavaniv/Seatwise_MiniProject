import fs from "node:fs";
import path from "node:path";

import { COOKIE, demoIsOn, DOMAIN, ids, q, removeTestAccounts, token } from "./db";

/**
 * Creates signed-in test accounts directly in the local database (Google sign-in cannot be automated):
 *   fresh   a new student who has not onboarded yet
 *   guest   an onboarded PCM student, visible to demo colleges (only when the demo is on)
 *   college an approved admissions officer of "Seatwise Demo University (sample)" (only when the demo is on)
 *   admin   a Seatwise administrator
 */
export default async function setup() {
  await removeTestAccounts();
  const base = process.env.E2E_BASE_URL ?? "http://localhost:3000";
  const dir = path.join(import.meta.dirname, ".auth");
  fs.mkdirSync(dir, { recursive: true });
  const demo = await demoIsOn();

  const user = async (id: string, name: string, role: string | null, extra = "") => {
    await q(`insert into "User"(id, name, email, role, "updatedAt"${extra ? ', "demoGuest"' : ""}) values ($1, $2, $3, $4, now()${extra ? ", true" : ""})`, [id, name, `${id}@${DOMAIN}`, role]);
    await q(`insert into "Session"("sessionToken", "userId", expires, "updatedAt") values ($1, $2, now() + interval '1 day', now())`, [token(id), id]);
    const url = new URL(base);
    fs.writeFileSync(path.join(dir, `${id}.json`), JSON.stringify({ cookies: [{ name: COOKIE, value: token(id), domain: url.hostname, path: "/", expires: -1, httpOnly: true, secure: false, sameSite: "Lax" }], origins: [] }));
  };

  await user(ids.fresh, "Test Student", null);
  await user(ids.admin, "Test Admin", "admin");
  await user(ids.minor, "Meera Test", "student");
  await q(
    `insert into "StudentProfile"("userId", "homeState", category, "class12Percent", "class12Status", stream, courses, "birthYear", "isMinor", discoverable, "guardianEmail", "guardianToken", "onboardedAt", "updatedAt")
     values ($1, 'Kerala', 'OPEN', 81, 'appearing', 'PCB', '{mbbs}', 2010, true, true, 'parent.of.meera@example.org', 'e2e-guardian-token', now(), now())`,
    [ids.minor],
  );
  if (demo) {
    await user(ids.guest, "Kiran Test", "student", "guest");
    await q(
      `insert into "StudentProfile"("userId", "homeState", category, "class12Percent", "class12Status", stream, courses, branches, states, "jeeMainRank", "birthYear", discoverable, "shareFields", score, "onboardedAt", "updatedAt", "aboutMe")
       values ($1, 'Karnataka', 'OPEN', 88, 'passed', 'PCM', '{btech-cse,bca}', '{"Computer Science"}', '{Karnataka}', 42000, 2007, true, '{name,email}', 71, now() - interval '3 days', now(), 'I build small apps and want to study computer science close to home.')`,
      [ids.guest],
    );
    await user(ids.college, "Test Admissions", "institution");
    await q(
      `insert into "InstitutionMember"(id, "userId", "institutionId", designation, "officialEmail", status, "decidedAt")
       select 'e2e-member', $1, id, 'Admissions officer (test)', $2, 'APPROVED', now() from "Institution" where "aisheCode" = 'DEMO-0001'`,
      [ids.college, `${ids.college}@${DOMAIN}`],
    );
  }
}
