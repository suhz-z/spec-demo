import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";

import { CUSTOMER_SESSION_COOKIE, encodeCustomerSession } from "@/modules/auth/session-token";

import { proxy } from "./proxy";

const ORIGINAL_SECRET = process.env.AUTH_SESSION_SECRET;

afterEach(() => {
  if (ORIGINAL_SECRET === undefined) delete process.env.AUTH_SESSION_SECRET;
  else process.env.AUTH_SESSION_SECRET = ORIGINAL_SECRET;
});

function request(pathname: string, cookie?: string): NextRequest {
  const result = new NextRequest(`http://localhost:3000${pathname}`);
  if (cookie) result.cookies.set(CUSTOMER_SESSION_COOKIE, cookie);
  return result;
}

describe("booking journey proxy", () => {
  it("redirects anonymous visitors away from booking and payment steps", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    const response = proxy(request("/plots/1/details"));

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fplots%2F1%2Fdetails",
    );
  });

  it("preserves the query string in the return path", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    const response = proxy(request("/plots/1/payment/pending?ref=SG-1"));

    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fplots%2F1%2Fpayment%2Fpending%3Fref%3DSG-1",
    );
  });

  it("lets anonymous visitors browse the map and summary", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    expect(proxy(request("/plots")).status).toBe(200);
    expect(proxy(request("/plots/1/summary")).status).toBe(200);
  });

  it("allows signed-in visitors through to the booking steps", () => {
    process.env.AUTH_SESSION_SECRET = "test-secret-at-least-16-characters";
    const cookie = encodeCustomerSession({
      id: "3f2504e0-4f89-41d3-9a0c-0305e82c3301",
      email: "asha@example.com",
      fullName: "Asha Buyer",
    });

    expect(proxy(request("/plots/1/details", cookie)).status).toBe(200);
  });
});
