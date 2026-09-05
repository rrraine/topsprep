'use client';

import { useRouter } from 'next/navigation';
import { SignInScreen, type SignInCredentials, type SignUpDetails } from '@topsprep/ui';
import { setAccessToken } from '@topsprep/ui/auth-token';
import { setSessionCookie } from '@topsprep/ui/session';
import { login, register } from '../lib/auth-api';

const ADMIN_APP_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL ?? 'http://localhost:3001';

export default function Home(): React.JSX.Element {
  const router = useRouter();

  function handleSignIn(credentials: SignInCredentials): void {
    login(credentials)
      .then(({ user, accessToken }) => {
        setAccessToken(accessToken);
        const role = user.role === 'ADMIN' ? 'admin' : 'student';
        setSessionCookie(role, { email: user.email, firstName: null, lastName: null });

        if (role === 'admin') {
          // An Admin account signed in from the Student app — hand off to the Admin app instead
          // of routing internally, since the Student app has no admin routes.
          window.location.href = ADMIN_APP_URL;
          return;
        }

        router.push('/onboarding');
      })
      .catch((error: unknown) => {
        // No error-display wiring yet (SignInScreen/SignInForm have no error slot) — log and
        // leave the user on the sign-in screen. See docs/API-ENDPOINTS.md "Known gaps".
        console.error('Sign-in failed', error);
      });
  }

  function handleSignUp(details: SignUpDetails): void {
    const nameParts = details.fullName.trim().split(/\s+/).filter(Boolean);
    // Sign-up always creates a Student account — there's no self-service admin registration, and
    // RegisterDto has no role field for the backend to trust even if there were.
    register({ email: details.email, password: details.password })
      .then(({ accessToken }) => {
        setAccessToken(accessToken);
        setSessionCookie('student', {
          email: details.email,
          firstName: nameParts[0] ?? null,
          lastName: nameParts.length > 1 ? nameParts.slice(1).join(' ') : null,
        });
        router.push('/onboarding');
      })
      .catch((error: unknown) => {
        console.error('Sign-up failed', error);
      });
  }

  return <SignInScreen onSignIn={handleSignIn} onSignUp={handleSignUp} />;
}
