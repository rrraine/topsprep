'use client';

import { useRouter } from 'next/navigation';
import { SignInScreen, type SignInCredentials } from '@topsprep/ui';
import { setAccessToken } from '@topsprep/ui/auth-token';
import { setSessionCookie } from '@topsprep/ui/session';
import { ADMIN_SIGN_IN_FEATURES } from './constants/sign-in.constant';
import { login } from '../lib/auth-api';

const STUDENT_APP_URL = process.env.NEXT_PUBLIC_STUDENT_APP_URL ?? 'http://localhost:3000';

export default function Home(): React.JSX.Element {
  const router = useRouter();

  function handleSignIn(credentials: SignInCredentials): void {
    login(credentials)
      .then(({ user, accessToken }) => {
        setAccessToken(accessToken);
        const role = user.role === 'ADMIN' ? 'admin' : 'student';
        setSessionCookie(role);

        if (role === 'student') {
          // A Student account signed in from the Admin app — hand off to the Student app instead
          // of routing internally, since the Admin app has no student routes.
          window.location.href = STUDENT_APP_URL;
          return;
        }

        router.push('/dashboard');
      })
      .catch((error: unknown) => {
        // No error-display wiring yet (SignInScreen/SignInForm have no error slot) — log and
        // leave the user on the sign-in screen. See docs/API-ENDPOINTS.md "Known gaps".
        console.error('Sign-in failed', error);
      });
  }

  return (
    <SignInScreen
      logoLabel="TOPSPREP Admin"
      heading="Admin Panel for TOPSPREP"
      subheading="Manage the content bank, review AI-drafted items, and oversee student progress analytics for TOPCIT exam prep."
      features={ADMIN_SIGN_IN_FEATURES}
      welcomeSubheading="Sign in to manage TOPSPREP content and students"
      allowSignUp={false}
      onSignIn={handleSignIn}
    />
  );
}
