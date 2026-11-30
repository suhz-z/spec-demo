import "server-only";

import { redirect } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";

import { getCustomerSession, getCurrentCustomerSession } from "./session.server";

function unauthenticated(): NextResponse {
  return NextResponse.json(
    { error: "authentication_required" },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

/** Route-handler guard. Always verify inside the handler, not just in proxy. */
export function requireApiCustomer(request: NextRequest): NextResponse | null {
  return getCustomerSession(request) ? null : unauthenticated();
}

/** Server-component guard: sends anonymous visitors to sign-in with a return path. */
export async function requireCustomerPage(next: string): Promise<void> {
  const session = await getCurrentCustomerSession();
  if (!session) redirect(`/login?next=${encodeURIComponent(next)}`);
}
