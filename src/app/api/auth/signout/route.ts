import { NextResponse, type NextRequest } from "next/server";

import { clearCustomerSession } from "@/modules/auth/session.server";
import { hasSameOrigin } from "@/modules/bookings/session.server";

export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) {
    return NextResponse.json(
      { error: "invalid_origin" },
      { status: 403, headers: { "Cache-Control": "no-store" } },
    );
  }

  const contentType = request.headers.get("content-type") ?? "";
  const isFormPost =
    contentType.includes("application/x-www-form-urlencoded") ||
    contentType.includes("multipart/form-data");

  const response = isFormPost
    ? NextResponse.redirect(new URL("/", request.url), { status: 303 })
    : NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  clearCustomerSession(response);
  return response;
}
