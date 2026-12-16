import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Playing needs an account: without a session cookie, /play sends to the
 * sign-in page. Only the cookie's presence is checked here; the server
 * actions check the session for real (startRun, escapeDoor).
 */
export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  return NextResponse.redirect(new URL("/connexion", request.url));
}

export const config = { matcher: ["/play"] };
