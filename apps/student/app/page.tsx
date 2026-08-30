'use client';

import { useRouter } from 'next/navigation';
import { SignInScreen } from '@topsprep/ui';

export default function Home(): React.JSX.Element {
  const router = useRouter();

  return (
    <SignInScreen
      onSignIn={() => router.push('/onboarding')}
      onSignUp={() => router.push('/onboarding')}
    />
  );
}
