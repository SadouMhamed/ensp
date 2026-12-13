import { NextResponse, type NextRequest } from "next/server";

/** Sign-in cookie set by the Java API (Spring Session, HttpOnly). */
const SESSION_COOKIE = "SESSION";

/**
 * Optimistic check only: if there is no session cookie at all, bounce to /login.
 * Real verification happens in src/lib/dal.ts (requireUser / requireAdmin),
 * which asks the Java API (GET /api/auth/me) whether the session is still valid.
 */
export function proxy(request: NextRequest) {
  if (!request.cookies.get(SESSION_COOKIE)?.value) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", request.nextUrl.pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*"],
};
