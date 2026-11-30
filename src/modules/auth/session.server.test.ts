import { createHmac } from "node:crypto";

import { NextRequest, NextResponse } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import {
  CUSTOMER_SESSION_COOKIE,
  clearCustomerSession,
  getCustomerSession,
  issueCustomerSession,
} from "./session.server";

const ORIGINAL_SECRET = process.env.AUTH_SESSION_SECRET;
const USER = {
  id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
  email: "asha@example.com",
  fullName: "Asha Buyer",
};

afterEach(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.AUTH_SESSION_SECRET;
  else process.env.AUTH_SESSION_SECRET = ORIGINAL_SECRET;
});

function requestWithCookie(value?: string): NextRequest {
  const request = new NextRequest("http://localhost:3000/villa/A-01");
  if (value) request.cookies.set(CUSTOMER_SESSION_COOKIE, value);
  return request;
}

function sign(payload: object): string {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", process.env.AUTH_SESSION_SECRET ?? "")
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

describe("customer session cookie", () => {
  it("issues a signed cookie that verifies on the next request", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    const response = new NextResponse();
    issueCustomerSession(response, USER);
    const cookie = response.cookies.get(CUSTOMER_SESSION_COOKIE)?.value ?? "";

    expect(cookie.split(".")).toHaveLength(2);
    expect(response.cookies.get(CUSTOMER_SESSION_COOKIE)?.httpOnly).toBe(true);
    expect(getCustomerSession(requestWithCookie(cookie))).toMatchObject({
      sub: USER.id,
      email: USER.email,
      name: USER.fullName,
    });
  });

  it("rejects tampered, unsigned, expired, and malformed sessions", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    const response = new NextResponse();
    issueCustomerSession(response, USER);
    const cookie = response.cookies.get(CUSTOMER_SESSION_COOKIE)?.value ?? "";
    const [payload] = cookie.split(".");

    expect(getCustomerSession(requestWithCookie(payload))).toBeNull();
    expect(getCustomerSession(requestWithCookie(`${payload}.not-a-signature`))).toBeNull();
    expect(getCustomerSession(requestWithCookie(`${payload}.${"A".repeat(43)}`))).toBeNull();

    const expired = sign({
      ...USER,
      iat: Math.floor(Date.now() / 1000) - 4000,
      exp: Math.floor(Date.now() / 1000) - 10,
    });
    expect(getCustomerSession(requestWithCookie(expired))).toBeNull();

    const wrongShape = sign({ sub: "not-a-uuid", email: 1, exp: 9 });
    expect(getCustomerSession(requestWithCookie(wrongShape))).toBeNull();
  });

  it("invalidates sessions when the signing secret rotates", () => {
    process.env.AUTH_SESSION_SECRET = "first-secret-at-least-16-characters";
    const issuer = new NextResponse();
    issueCustomerSession(issuer, USER);
    const cookie = issuer.cookies.get(CUSTOMER_SESSION_COOKIE)?.value ?? "";

    process.env.AUTH_SESSION_SECRET = "second-secret-at-least-16-characters";
    expect(getCustomerSession(requestWithCookie(cookie))).toBeNull();
  });

  it("expires the cookie on sign-out", () => {
    const response = new NextResponse();
    clearCustomerSession(response);
    expect(response.cookies.get(CUSTOMER_SESSION_COOKIE)?.maxAge).toBe(0);
  });
});
