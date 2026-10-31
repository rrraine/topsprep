'use client';

import { useRouter } from 'next/navigation';
import { OnboardingWizard, type OnboardingOutcome } from '@topsprep/ui';
import { saveExamGoal } from '../../lib/onboarding-api';

export default function OnboardingPage(): React.JSX.Element {
  const router = useRouter();

  async function handleComplete(outcome: OnboardingOutcome): Promise<void> {
    // Best-effort — see saveExamGoal's own doc comment. The wizard's exit routing shouldn't
    // block on it.
    try {
      await saveExamGoal(outcome.targetExamDate, outcome.goalCompetencyLevel);
    } catch {
      // Swallowed intentionally — the TOPCIT Countdown just stays empty until the student
      // revisits their profile.
    }

    // Take Pre-Test → the standalone quiz flow. Skip for Now → straight to the dashboard shell.
    router.push(outcome.startedPreTest ? '/pre-assessment' : '/dashboard');
  }

  return <OnboardingWizard onComplete={handleComplete} />;
}
