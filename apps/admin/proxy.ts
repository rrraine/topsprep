import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, isStaffRole, parseSessionRole } from '@topsprep/ui/session';
import { OPEN_AUTH_PATHS, SIGN_IN_PATH } from './app/constants/auth-routes.constant';
import { ROLE_HOME, canAccessPath } from './app/constants/role-access.constant';

const STUDENT_APP_URL = process.env.STUDENT_APP_URL ?? 'http://localhost:3000';

/**
 * @description Route guard for the Admin app. Unauthenticated visitors are sent to the sign-in
 * screen; visitors with a student session are sent to the Student app instead of the sign-in
 * screen, since they're already signed in — just on the wrong app. See
 * `packages/ui/src/lib/session.ts` for how the session cookie is set (FE-only demo auth, no
 * real backend verification yet).
 */
export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const role = parseSessionRole(request.cookies.get(AUTH_COOKIE_NAME)?.value);

  // Forgot/reset password: open to everyone, and never redirected away from — the cookie may be
  // stale or for the other role, and a reset link has to work regardless.
  if (OPEN_AUTH_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  // The sign-in screen itself — no session required to view it.
  if (pathname === SIGN_IN_PATH) {
    // A bare "/" with no query string means landing on the sign-in screen with nothing else to
    // show — safe to skip past it. A query string means the sign-in screen has something to
    // render even for an already-signed-in visitor (mirrors apps/student/proxy.ts, which has a
    // real case of this with Google OAuth errors), so don't redirect out from under it.
    if (request.nextUrl.search === '') {
      // Already signed in to the Admin app and landing on the sign-in screen (e.g. handed off
      // here right after an Admin-account login from the Student app) — skip straight to the
      // role's home page instead of showing the sign-in form again.
      if (isStaffRole(role)) {
        return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
      }
      if (role === 'student') {
        return NextResponse.redirect(STUDENT_APP_URL);
      }
    }
    return NextResponse.next();
  }

  if (role === 'student') {
    return NextResponse.redirect(STUDENT_APP_URL);
  }

  if (!isStaffRole(role)) {
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }

  if (!canAccessPath(role, pathname)) {
    return NextResponse.redirect(new URL(ROLE_HOME[role], request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest|icon|apple-icon|brand/|drawio-libs/).*)',
  ],
};
