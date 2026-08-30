'use client';

import { useState } from 'react';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
  DEFAULT_PRE_TEST_MODULES,
} from '../../constants/onboarding.constant';
import { OnboardingStepDots } from './OnboardingStepDots';
import { OnboardingTopBar } from './OnboardingTopBar';
import { ExamDateStep, type ExamDateOption } from './steps/ExamDateStep';
import { GoalLevelStep, type GoalLevelOption } from './steps/GoalLevelStep';
import { StartingPointStep, type PreTestModule } from './steps/StartingPointStep';

export type OnboardingOutcome = {
  examDateId: string;
  goalLevelId: string;
  startedPreTest: boolean;
};

export interface OnboardingWizardProps {
  logoLabel?: string;
  examDateOptions?: ExamDateOption[];
  goalLevelOptions?: GoalLevelOption[];
  preTestModules?: PreTestModule[];
  onManualExamDateClick?: () => void;
  /** Fires when the student either starts the pre-test or skips it — the wizard's exit point. */
  onComplete?: (outcome: OnboardingOutcome) => void;
}

const TOTAL_STEPS = 3;

/**
 * @description Single-screen onboarding wizard for new students: exam date → target level →
 * pre-test starting point. All three steps live in one component and swap in place with a
 * direction-aware slide/fade rather than routing between pages, so state (selections, scroll
 * position) never resets between steps. Selection and navigation state is all local — this is
 * a UI-only build with no persistence or API calls yet.
 * @param props - Optional data overrides and the completion callback.
 */
export function OnboardingWizard({
  logoLabel = 'TOPSPREP',
  examDateOptions = DEFAULT_EXAM_DATE_OPTIONS,
  goalLevelOptions = DEFAULT_GOAL_LEVEL_OPTIONS,
  preTestModules = DEFAULT_PRE_TEST_MODULES,
  onManualExamDateClick,
  onComplete,
}: OnboardingWizardProps): React.JSX.Element {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [examDateId, setExamDateId] = useState<string | null>(null);
  const [goalLevelId, setGoalLevelId] = useState<string | null>(null);

  function goTo(nextStep: number, dir: 'forward' | 'backward'): void {
    setDirection(dir);
    setStep(nextStep);
  }

  function handleComplete(startedPreTest: boolean): void {
    if (!examDateId || !goalLevelId) return;
    onComplete?.({ examDateId, goalLevelId, startedPreTest });
  }

  const animationClass =
    direction === 'forward'
      ? 'motion-safe:animate-[onboarding-step-in-forward_280ms_ease-out]'
      : 'motion-safe:animate-[onboarding-step-in-backward_280ms_ease-out]';

  return (
    <div className="flex min-h-screen w-full flex-col bg-cream">
      <OnboardingTopBar
        logoLabel={logoLabel}
        currentStep={step}
        totalSteps={TOTAL_STEPS}
        onBack={step > 1 ? () => goTo(step - 1, 'backward') : undefined}
      />

      <div className="flex flex-1 justify-center px-6">
        <div className="w-full max-w-[420px]">
          <OnboardingStepDots currentStep={step} totalSteps={TOTAL_STEPS} />

          <div key={step} className={animationClass}>
            {step === 1 ? (
              <ExamDateStep
                options={examDateOptions}
                selectedId={examDateId}
                onSelect={setExamDateId}
                onManualEntryClick={onManualExamDateClick}
                onContinue={() => goTo(2, 'forward')}
              />
            ) : null}

            {step === 2 ? (
              <GoalLevelStep
                options={goalLevelOptions}
                selectedId={goalLevelId}
                onSelect={setGoalLevelId}
                onContinue={() => goTo(3, 'forward')}
              />
            ) : null}

            {step === 3 ? (
              <StartingPointStep
                modules={preTestModules}
                onTakePreTest={() => handleComplete(true)}
                onSkip={() => handleComplete(false)}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
