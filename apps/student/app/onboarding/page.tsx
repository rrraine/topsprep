'use client';

import { useRouter } from 'next/navigation';
import { OnboardingWizard, type OnboardingOutcome } from '@topsprep/ui';
import { saveExamGoal } from '../../lib/onboarding-api';
import { suggestSchools, updateStudentProfile } from '../../lib/profile-api';

export default function OnboardingPage(): React.JSX.Element {
  const router = useRouter();

  async function handleComplete(outcome: OnboardingOutcome): Promise<void> {
    // Best-effort — see saveExamGoal's own doc comment. The wizard's exit routing shouldn't
    // block on either save. A picked suggestion (schoolId set) is sent as-is; otherwise non-blank
    // typed text goes as schoolName, resolved server-side (exact-canonical reuse, else a new
    // PENDING row pending admin review).
    const schoolAndRegion = {
      ...(outcome.schoolId
        ? { schoolId: outcome.schoolId }
        : outcome.school
          ? { schoolName: outcome.school }
          : {}),
      ...(outcome.region ? { region: outcome.region } : {}),
    };
    await Promise.allSettled([
      saveExamGoal(outcome.targetExamDate, outcome.goalCompetencyLevel),
      // Swallowed on failure like the exam goal — both can be set later in Account › Profile.
      Object.keys(schoolAndRegion).length > 0
        ? updateStudentProfile(schoolAndRegion)
        : Promise.resolve(),
    ]);

    // Take Pre-Test → the standalone quiz flow. Skip for Now → straight to the dashboard shell.
    router.push(outcome.startedPreTest ? '/pre-assessment' : '/dashboard');
  }

  return <OnboardingWizard onComplete={handleComplete} onSchoolQuery={suggestSchools} />;
}
