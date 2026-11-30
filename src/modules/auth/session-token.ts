import { createHmac, timingSafeEqual } from "node:crypto";

export const CUSTOMER_SESSION_COOKIE = "sg_customer_session";

/** Local-only fallback; production must configure AUTH_SESSION_SECRET. */
const DEVELOPMENT_SESSION_SECRET = "spectra-gardens-local-customer-session-secret-change-me";
export const CUSTOMER_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type CustomerSession = {
  sub: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
};

export type SessionUser = { id: string; email: string; fullName: string };

function secret(): string {
  return process.env.AUTH_SESSION_SECRET ?? DEVELOPMENT_SESSION_SECRET;
}

function signature(payload: string): string {
  return createHmac("sha256", secret()).update(payload, "utf8").digest("base64url");
}

function isSession(value: unknown): value is CustomerSession {
  if (!value || typeof value !== "object") return false;
  const session = value as Partial<CustomerSession>;
  return (
    typeof session.sub === "string" &&
    UUID_PATTERN.test(session.sub) &&
    typeof session.email === "string" &&
    session.email.length <= 320 &&
    typeof session.name === "string" &&
    session.name.length <= 160 &&
    typeof session.iat === "number" &&
    Number.isFinite(session.iat) &&
    typeof session.exp === "number" &&
    Number.isFinite(session.exp) &&
    session.exp > Date.now() / 1000
  );
}

/** Pure token codec, shared by route handlers, server components, and proxy. */
export function encodeCustomerSession(user: SessionUser): string {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      name: user.fullName,
      iat: issuedAt,
      exp: issuedAt + CUSTOMER_SESSION_MAX_AGE_SECONDS,
    } satisfies CustomerSession),
  ).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

export function decodeCustomerSession(value: string | undefined): CustomerSession | null {
  if (!value) return null;
  const separator = value.indexOf(".");
  if (separator <= 0) return null;
  const payload = value.slice(0, separator);
  const received = value.slice(separator + 1);
  if (!/^[A-Za-z0-9_-]+$/.test(payload) || !/^[A-Za-z0-9_-]+$/.test(received)) return null;

  const expected = Buffer.from(signature(payload), "utf8");
  const actual = Buffer.from(received, "utf8");
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

  try {
    const parsed: unknown = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return isSession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
