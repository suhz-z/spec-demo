import "server-only";

import { cookies } from "next/headers";
import type { NextRequest, NextResponse } from "next/server";

import {
  CUSTOMER_SESSION_COOKIE,
  CUSTOMER_SESSION_MAX_AGE_SECONDS,
  decodeCustomerSession,
  encodeCustomerSession,
  type CustomerSession,
  type SessionUser,
} from "./session-token";

export { CUSTOMER_SESSION_COOKIE, type CustomerSession } from "./session-token";

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict" as const,
    path: "/",
  };
}

/** Issues a signed, stateless customer session on an outward response. */
export function issueCustomerSession(response: NextResponse, user: SessionUser): void {
  response.cookies.set(CUSTOMER_SESSION_COOKIE, encodeCustomerSession(user), {
    ...cookieOptions(),
    maxAge: CUSTOMER_SESSION_MAX_AGE_SECONDS,
  });
}

export function clearCustomerSession(response: NextResponse): void {
  response.cookies.set(CUSTOMER_SESSION_COOKIE, "", {
    ...cookieOptions(),
    maxAge: 0,
  });
}

export function getCustomerSession(request: NextRequest): CustomerSession | null {
  return decodeCustomerSession(request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value);
}

/** Reads the same verified identity from a server component. */
export async function getCurrentCustomerSession(): Promise<CustomerSession | null> {
  const store = await cookies();
  return decodeCustomerSession(store.get(CUSTOMER_SESSION_COOKIE)?.value);
}
