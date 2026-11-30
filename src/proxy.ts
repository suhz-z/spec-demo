import { NextResponse, type NextRequest } from "next/server";

import { ACCOUNT_REQUIRED_FLOW_STEPS } from "@/modules/auth/redirect";
import { CUSTOMER_SESSION_COOKIE, decodeCustomerSession } from "@/modules/auth/session-token";

/**
 * Page-level gate for the demo booking journey. Redirecting before rendering
 * gives anonymous visitors a real 307 instead of a post-stream client redirect.
 * Server actions and route handlers still verify auth independently.
 */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const segments = pathname.split("/").filter(Boolean);
  if (segments[0] !== "plots") return NextResponse.next();

  const step = segments.slice(2).join("/");
  if (!ACCOUNT_REQUIRED_FLOW_STEPS.has(step)) return NextResponse.next();

  const cookie = request.cookies.get(CUSTOMER_SESSION_COOKIE)?.value;
  if (decodeCustomerSession(cookie)) return NextResponse.next();

  const destination = request.nextUrl.clone();
  destination.pathname = "/login";
  destination.search = `?next=${encodeURIComponent(pathname + request.nextUrl.search)}`;
  return NextResponse.redirect(destination);
}

export const config = {
  matcher: ["/plots/:path*"],
};
