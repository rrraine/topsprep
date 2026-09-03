'use client';

import { useRouter } from 'next/navigation';
import { SignInScreen, type SignInCredentials } from '@topsprep/ui';
import { resolveRoleFromCredentials, setSessionCookie } from '@topsprep/ui/session';

const ADMIN_APP_URL = process.env.NEXT_PUBLIC_ADMIN_APP_URL ?? 'http://localhost:3001';

export default function Home(): React.JSX.Element {
  const router = useRouter();

  function handleSignIn(credentials: SignInCredentials): void {
    const role = resolveRoleFromCredentials(credentials.email, credentials.password);
    setSessionCookie(role);

    if (role === 'admin') {
      // Demo admin credentials entered on the Student app — hand off to the Admin app instead
      // of routing internally, since the Student app has no admin routes.
      window.location.href = ADMIN_APP_URL;
      return;
    }

    router.push('/onboarding');
  }

  function handleSignUp(): void {
    // Sign-up always creates a student account — there's no self-service admin registration.
    setSessionCookie('student');
    router.push('/onboarding');
  }

  return <SignInScreen onSignIn={handleSignIn} onSignUp={handleSignUp} />;
}
