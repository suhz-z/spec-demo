import { NextResponse, type NextRequest } from "next/server";

import { getCustomerSession } from "@/modules/auth/session.server";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const session = getCustomerSession(request);
  if (!session) {
    return NextResponse.json(
      { error: "authentication_required" },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }
  return NextResponse.json(
    { user: { id: session.sub, email: session.email, fullName: session.name } },
    { headers: { "Cache-Control": "no-store" } },
  );
}
