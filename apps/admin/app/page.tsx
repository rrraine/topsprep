'use client';

import { useRouter } from 'next/navigation';
import { SignInScreen, type SignInCredentials } from '@topsprep/ui';
import { resolveRoleFromCredentials, setSessionCookie } from '@topsprep/ui/session';
import { ADMIN_SIGN_IN_FEATURES } from './constants/sign-in.constant';

const STUDENT_APP_URL = process.env.NEXT_PUBLIC_STUDENT_APP_URL ?? 'http://localhost:3000';

export default function Home(): React.JSX.Element {
  const router = useRouter();

  function handleSignIn(credentials: SignInCredentials): void {
    const role = resolveRoleFromCredentials(credentials.email, credentials.password);
    setSessionCookie(role);

    if (role === 'student') {
      // Demo student credentials entered on the Admin app — hand off to the Student app instead
      // of routing internally, since the Admin app has no student routes.
      window.location.href = STUDENT_APP_URL;
      return;
    }

    router.push('/dashboard');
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
