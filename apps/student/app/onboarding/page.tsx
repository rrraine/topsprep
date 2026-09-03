'use client';

import { useRouter } from 'next/navigation';
import { OnboardingWizard, type OnboardingOutcome } from '@topsprep/ui';

export default function OnboardingPage(): React.JSX.Element {
  const router = useRouter();

  function handleComplete(outcome: OnboardingOutcome): void {
    // Take Pre-Test → the standalone quiz flow. Skip for Now → straight to the dashboard shell.
    router.push(outcome.startedPreTest ? '/pre-assessment' : '/dashboard');
  }

  return <OnboardingWizard onComplete={handleComplete} />;
}
