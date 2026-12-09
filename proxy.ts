// The sign-in gate (Next.js "proxy", formerly "middleware").
// Runs before every page. It only checks that a session cookie EXISTS:
// a quick convenience redirect, not real security. The real check happens
// on the server in app/(app)/layout.tsx (pages) and requireUser() (API routes).
import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

// Pages anyone may open without signing in.
const PUBLIC_PATHS = new Set(["/", "/sign-in", "/sign-up"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname)) return NextResponse.next();

  if (!getSessionCookie(request)) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Skip API routes (they answer 401 themselves), Next's own files, and static files.
  matcher: ["/((?!api/|_next/static|_next/image|favicon\.ico).*)"],
};
