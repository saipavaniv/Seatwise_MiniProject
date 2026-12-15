/**
 * One-off: encrypts phone numbers saved before field encryption existed. Safe to run many times;
 * values that are already encrypted are skipped.   npm run privacy:encrypt
 */
import { db } from "./client";
import { encryptField, isEncrypted } from "../lib/field-crypto";

async function main() {
  const rows = await db.studentProfile.findMany({ where: { phone: { not: null } }, select: { userId: true, phone: true } });
  let done = 0;
  for (const r of rows) {
    if (!r.phone || isEncrypted(r.phone)) continue;
    await db.studentProfile.update({ where: { userId: r.userId }, data: { phone: encryptField(r.phone, r.userId) } });
    done++;
  }
  console.log(`Encrypted ${done} phone number${done === 1 ? "" : "s"}; ${rows.length - done} were already encrypted.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
