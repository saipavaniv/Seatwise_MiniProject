import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { decryptField, encryptField, isEncrypted, resetKeyCacheForTests } from "../lib/field-crypto";
import { maskEmail, maskPhone, REPORT_REASONS, reportReasonLabel } from "../lib/privacy";

const KEY = Buffer.alloc(32, 7).toString("base64");

describe("phone numbers are encrypted at rest", () => {
  beforeEach(() => {
    process.env.FIELD_ENCRYPTION_KEY = KEY;
    resetKeyCacheForTests();
  });
  afterEach(() => {
    delete process.env.FIELD_ENCRYPTION_KEY;
    resetKeyCacheForTests();
  });

  it("round-trips, and the stored value contains no digits of the number", () => {
    const enc = encryptField("9876543210", "user_a")!;
    expect(isEncrypted(enc)).toBe(true);
    expect(enc).not.toContain("9876543210");
    expect(enc).not.toContain("43210");
    expect(decryptField(enc, "user_a")).toBe("9876543210");
  });

  it("uses a fresh IV, so the same number never looks the same twice", () => {
    expect(encryptField("9876543210", "user_a")).not.toBe(encryptField("9876543210", "user_a"));
  });

  it("refuses a value copied onto another student's row", () => {
    const enc = encryptField("9876543210", "user_a")!;
    expect(() => decryptField(enc, "user_b")).toThrow();
  });

  it("refuses a tampered value", () => {
    const enc = encryptField("9876543210", "user_a")!;
    const flipped = enc.slice(0, -2) + (enc.at(-2) === "A" ? "B" : "A") + enc.at(-1);
    expect(() => decryptField(flipped, "user_a")).toThrow();
  });

  it("refuses to decrypt with a different key", () => {
    const enc = encryptField("9876543210", "user_a")!;
    process.env.FIELD_ENCRYPTION_KEY = Buffer.alloc(32, 9).toString("base64");
    resetKeyCacheForTests();
    expect(() => decryptField(enc, "user_a")).toThrow();
  });

  it("passes through empty values and numbers saved before encryption existed", () => {
    expect(encryptField("", "u")).toBeNull();
    expect(decryptField(null, "u")).toBeNull();
    expect(decryptField("9876543210", "u")).toBe("9876543210");
    const enc = encryptField("9876543210", "u")!;
    expect(encryptField(enc, "u")).toBe(enc); // never double-encrypted
  });

  it("rejects a key of the wrong length", () => {
    process.env.FIELD_ENCRYPTION_KEY = Buffer.alloc(16).toString("base64");
    resetKeyCacheForTests();
    expect(() => encryptField("9876543210", "u")).toThrow(/32 bytes/);
  });

  it("falls back to a key derived from AUTH_SECRET", () => {
    delete process.env.FIELD_ENCRYPTION_KEY;
    process.env.AUTH_SECRET = "test-secret-for-hkdf";
    resetKeyCacheForTests();
    expect(decryptField(encryptField("9123456780", "u"), "u")).toBe("9123456780");
  });
});

describe("admin screens see masks, not contact details", () => {
  it("masks emails and phones", () => {
    expect(maskEmail("riya.sharma@gmail.com")).toBe("r•••@gmail.com");
    expect(maskEmail(null)).toBe("—");
    expect(maskPhone("9876543210")).toBe("••••••10");
  });
  it("has a label for every report reason", () => {
    const keys = REPORT_REASONS.map((r) => r.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const k of keys) expect(reportReasonLabel(k)).not.toBe(k);
  });
});
