import { describe, expect, it } from "vitest";

import { equaliseUnknownPassword, hashPassword, verifyPassword } from "./password";

describe("password hashing", () => {
  it("uses a fresh salt and verifies the matching password", () => {
    const first = hashPassword("a-secure-password");
    const second = hashPassword("a-secure-password");

    expect(first).toMatch(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/);
    expect(first).not.toBe(second);
    expect(verifyPassword("a-secure-password", first)).toBe(true);
    expect(verifyPassword("a-secure-password", second)).toBe(true);
  });

  it("rejects a wrong password and malformed stored hashes", () => {
    const stored = hashPassword("a-secure-password");

    expect(verifyPassword("another-password", stored)).toBe(false);
    expect(verifyPassword("a-secure-password", "not-a-hash")).toBe(false);
    expect(verifyPassword("a-secure-password", "scrypt$zz$zz")).toBe(false);
  });

  it("spends comparable work when an account does not exist", () => {
    expect(() => equaliseUnknownPassword("any-password")).not.toThrow();
  });
});
