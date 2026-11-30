import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * Passwords are hashed with Node's built-in scrypt. The encoded value keeps the
 * algorithm next to the salt and derived key so the cost is explicit and the
 * format can be changed without invalidating every account at once.
 */
const ALGORITHM = "scrypt";
const SALT_BYTES = 16;
const KEY_BYTES = 64;

export function hashPassword(password: string): string {
  const salt = randomBytes(SALT_BYTES);
  const derived = scryptSync(password, salt, KEY_BYTES);
  return `${ALGORITHM}$${salt.toString("hex")}$${derived.toString("hex")}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const [algorithm, saltHex, hashHex] = storedHash.split("$");
  if (algorithm !== ALGORITHM || !saltHex || !hashHex) return false;

  const salt = Buffer.from(saltHex, "hex");
  const expected = Buffer.from(hashHex, "hex");
  if (salt.length !== SALT_BYTES || expected.length !== KEY_BYTES) return false;

  const actual = scryptSync(password, salt, KEY_BYTES);
  return timingSafeEqual(actual, expected);
}

const DUMMY_HASH = hashPassword("spectra-gardens-unknown-user-placeholder");

/** Keeps sign-in timings comparable when an email has no account. */
export function equaliseUnknownPassword(password: string): void {
  verifyPassword(password, DUMMY_HASH);
}
