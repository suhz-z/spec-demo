import { NextRequest, NextResponse } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { requireApiCustomer } from "./guards.server";
import { CUSTOMER_SESSION_COOKIE, issueCustomerSession } from "./session.server";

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

function request(cookie?: string): NextRequest {
  const result = new NextRequest("http://localhost:3000/api/holds");
  if (cookie) result.cookies.set(CUSTOMER_SESSION_COOKIE, cookie);
  return result;
}

describe("API customer guard", () => {
  it("returns 401 without a signed customer session", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    expect(requireApiCustomer(request())?.status).toBe(401);
  });

  it("allows a request with a signed customer session", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    const issuer = new NextResponse();
    issueCustomerSession(issuer, USER);
    const cookie = issuer.cookies.get(CUSTOMER_SESSION_COOKIE)?.value ?? "";

    expect(requireApiCustomer(request(cookie))).toBeNull();
  });
});
