'use client';

import { useRef } from 'react';
import { useRouter } from 'next/navigation';
import { OnboardingWizard, useToast, type OnboardingOutcome } from '@topsprep/ui';
import { saveExamGoal } from '../../lib/onboarding-api';
import { suggestSchools, updateStudentProfile } from '../../lib/profile-api';

export default function OnboardingPage(): React.JSX.Element {
  const router = useRouter();
  const toast = useToast();
  // Stops a double-tap on the final button from sending two saves at once.
  const isSaving = useRef(false);

  async function handleComplete(outcome: OnboardingOutcome): Promise<void> {
    if (isSaving.current) return;
    isSaving.current = true;

    try {
      // The exam goal is what marks a student as onboarded (sign-in sends anyone without a goal
      // level back here), so it must really save: try once more on failure, and if it still
      // fails stay on this screen instead of leaving a half-finished account behind.
      try {
        await saveExamGoal(outcome.targetExamDate, outcome.goalCompetencyLevel);
      } catch {
        await saveExamGoal(outcome.targetExamDate, outcome.goalCompetencyLevel);
      }
    } catch {
      toast.error("We couldn't save your exam goal. Check your connection and try again.");
      isSaving.current = false;
      return;
    }

    // School/region stay best-effort — both can be set later in Account › Profile. A picked
    // suggestion (schoolId set) is sent as-is; otherwise non-blank typed text goes as schoolName,
    // resolved server-side (exact-canonical reuse, else a new PENDING row pending admin review).
    const schoolAndRegion = {
      ...(outcome.schoolId
        ? { schoolId: outcome.schoolId }
        : outcome.school
          ? { schoolName: outcome.school }
          : {}),
      ...(outcome.region ? { region: outcome.region } : {}),
    };
    if (Object.keys(schoolAndRegion).length > 0) {
      await updateStudentProfile(schoolAndRegion).catch(() => undefined);
    }

    // Take Pre-Test → the standalone quiz flow. Skip for Now → straight to the dashboard shell.
    router.push(outcome.startedPreTest ? '/pre-assessment' : '/dashboard');
  }

  return <OnboardingWizard onComplete={handleComplete} onSchoolQuery={suggestSchools} />;
}
