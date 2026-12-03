import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME, isStaffRole, parseSessionRole } from '@topsprep/ui/session';
import {
  OPEN_AUTH_PATHS,
  PUBLIC_PAGE_PATHS,
  SIGN_IN_PATH,
} from './app/constants/auth-routes.constant';

const ADMIN_APP_URL = process.env.ADMIN_APP_URL ?? 'http://localhost:3001';

/**
 * @description Route guard for the Student app. Unauthenticated visitors are sent to the
 * sign-in screen; visitors with an admin session are sent to the Admin app instead of the
 * sign-in screen, since they're already signed in — just on the wrong app. See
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

  // Public pages (e.g. /changelog): readable by anyone, and admins aren't bounced to their app.
  if (PUBLIC_PAGE_PATHS.includes(pathname)) {
    return NextResponse.next();
  }

  // The sign-in screen itself — no session required to view it.
  if (pathname === SIGN_IN_PATH) {
    // A bare "/" with no query string means landing on the sign-in screen with nothing else to
    // show — safe to skip past it. A query string (e.g. `?googleError=...`, set by the backend's
    // OAuth redirect filter — see apps/student/app/page.tsx's toGoogleErrorMessage) means the
    // sign-in screen has something to render even for an already-signed-in visitor, so don't
    // redirect out from under it.
    if (request.nextUrl.search === '') {
      // Already signed in as student and landing on the sign-in screen (e.g. handed off here
      // right after a Student-account login from the Admin app) — skip straight to the dashboard
      // instead of showing the sign-in form again.
      if (role === 'student') {
        return NextResponse.redirect(new URL('/dashboard', request.url));
      }
      if (isStaffRole(role)) {
        return NextResponse.redirect(ADMIN_APP_URL);
      }
    }
    return NextResponse.next();
  }

  if (isStaffRole(role)) {
    return NextResponse.redirect(ADMIN_APP_URL);
  }

  if (role !== 'student') {
    return NextResponse.redirect(new URL(SIGN_IN_PATH, request.url));
  }

  return NextResponse.next();
}

// `question-images/` is skipped so the Admin panel (another origin, no student session) can show
// a question's context image too — they're plain public files, same as `pebble/`.
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|manifest|icon|apple-icon|pebble/|question-images/|drawio-libs/).*)',
  ],
};
