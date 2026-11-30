import { NextResponse, type NextRequest } from "next/server";

import { signIn, signInInputSchema } from "@/modules/auth/auth-domain";
import { issueCustomerSession } from "@/modules/auth/session.server";
import { userRepository } from "@/modules/auth/user-repository.server";
import { hasSameOrigin } from "@/modules/bookings/session.server";

export const runtime = "nodejs";

function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: NextRequest) {
  if (!hasSameOrigin(request)) return json({ error: "invalid_origin" }, 403);

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 8_192) return json({ error: "invalid_request" }, 413);
    body = JSON.parse(text);
  } catch {
    return json({ error: "invalid_request" }, 400);
  }

  const input = signInInputSchema.safeParse(body);
  if (!input.success) return json({ error: "invalid_request" }, 400);

  try {
    const result = await signIn(input.data, userRepository);
    if (result.kind === "unavailable") return json({ error: "temporarily_unavailable" }, 503);
    if (result.kind === "invalid_credentials") {
      return json({ error: "invalid_credentials" }, 401);
    }

    const response = json({ user: result.user });
    issueCustomerSession(response, result.user);
    return response;
  } catch {
    return json({ error: "temporarily_unavailable" }, 503);
  }
}
