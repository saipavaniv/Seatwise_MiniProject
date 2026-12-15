/**
 * Field-level encryption for students' contact details (phone numbers).
 *
 * AES-256-GCM, a fresh 12-byte IV per value, and the student's id bound in as additional
 * authenticated data: a ciphertext copied onto another student's row fails to decrypt.
 * Stored form: "enc:v1:" + base64url(iv | tag | ciphertext). The "v1" leaves room to rotate keys.
 *
 * The key comes from FIELD_ENCRYPTION_KEY (32 bytes, base64). If it is not set, a key is derived
 * from AUTH_SECRET with HKDF, so an existing deployment keeps working; set a separate key in
 * production and keep it out of the database and out of Git.
 *
 * Only the server decrypts, and only in three places: the student's own profile and data export,
 * and a college's Contacts page for a consent that the student gave, that is still active,
 * that includes the phone, and that the college has unlocked. No admin page decrypts.
 */
import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto";

const PREFIX = "enc:v1:";
let cached: Buffer | null = null;

function key(): Buffer {
  if (cached) return cached;
  const raw = process.env.FIELD_ENCRYPTION_KEY;
  if (raw) {
    const k = Buffer.from(raw, "base64");
    if (k.length !== 32) throw new Error("FIELD_ENCRYPTION_KEY must be 32 bytes, base64-encoded (openssl rand -base64 32)");
    return (cached = k);
  }
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("Set FIELD_ENCRYPTION_KEY (or AUTH_SECRET) to encrypt contact details");
  return (cached = Buffer.from(hkdfSync("sha256", secret, "seatwise-field-encryption", "contact-details-v1", 32)));
}

export const isEncrypted = (s: string | null | undefined) => !!s && s.startsWith(PREFIX);

/** Encrypts a value for one owner (the student's user id). Empty in, null out. */
export function encryptField(plain: string | null | undefined, ownerId: string): string | null {
  if (!plain) return null;
  if (isEncrypted(plain)) return plain;
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(ownerId, "utf8"));
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return PREFIX + Buffer.concat([iv, c.getAuthTag(), ct]).toString("base64url");
}

/** Decrypts a value stored by encryptField. Values saved before encryption existed are returned as they are. */
export function decryptField(stored: string | null | undefined, ownerId: string): string | null {
  if (!stored) return null;
  if (!isEncrypted(stored)) return stored;
  const buf = Buffer.from(stored.slice(PREFIX.length), "base64url");
  const d = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
  d.setAAD(Buffer.from(ownerId, "utf8"));
  d.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([d.update(buf.subarray(28)), d.final()]).toString("utf8");
}

/** For tests only: forget the cached key after changing the environment. */
export function resetKeyCacheForTests() {
  cached = null;
}
