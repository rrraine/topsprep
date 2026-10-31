'use client';

import { Suspense, useEffect, useRef } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { setAccessToken } from '@topsprep/ui/auth-token';
import { setSessionCookie } from '@topsprep/ui/session';
import { exchangeGoogleCode } from '../../../lib/auth-api';
import { onboardingEntryPath } from '../../../lib/terms-acceptance';

const ADMIN_APP_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL ?? 'http://localhost:3001';

/**
 * @description Landing point for `/auth/google/callback`'s redirect handoff
 * (docs/TO-RESOLVE.md #8) — trades the one-time `?code=` for a real `AuthSession` via
 * `POST /auth/google/exchange`, then finishes sign-in exactly like `handleSignIn` in `app/page.tsx`
 * (store the access token, set the route-guard session cookie, route by role). A missing/invalid
 * code, or an exchange failure, sends the student back to the sign-in page rather than stranding
 * them on a blank screen. Wrapped in `Suspense` — required by Next.js since `useSearchParams`
 * opts the page out of static rendering unless a boundary is present.
 */
export default function GoogleAuthCallback(): React.JSX.Element {
  return (
    <Suspense fallback={<CallbackFallback />}>
      <GoogleAuthCallbackContent />
    </Suspense>
  );
}

function GoogleAuthCallbackContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  // Guards against React Strict Mode's dev double-invoke firing the exchange twice — the code is
  // single-use server-side, so a second call would otherwise always fail and misreport a real
  // success as an error.
  const hasStarted = useRef(false);

  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;

    const code = searchParams.get('code');
    if (!code) {
      router.replace('/?googleError=missing_code');
      return;
    }

    exchangeGoogleCode(code)
      .then(({ user, accessToken }) => {
        setAccessToken(accessToken);
        const role = user.role === 'ADMIN' ? 'admin' : 'student';
        setSessionCookie(role, {
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        });

        if (role === 'admin') {
          window.location.href = ADMIN_APP_URL;
          return;
        }

        // No goal level yet means a new (or never-onboarded) Google account — Terms & Conditions
        // first unless this device already saw them accept, same rule as an email sign-in.
        router.replace(
          user.goalCompetencyLevel === null ? onboardingEntryPath(user.email) : '/onboarding',
        );
      })
      .catch((exchangeError: unknown) => {
        console.error('Google sign-in exchange failed', exchangeError);
        router.replace('/?googleError=server_error');
      });
  }, [router, searchParams]);

  return <CallbackFallback />;
}

function CallbackFallback(): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-pb-surface">
      <p className="text-sm text-pb-faint">Finishing sign-in…</p>
    </div>
  );
}
