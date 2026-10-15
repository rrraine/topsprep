'use client';

import { useRef, useState } from 'react';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
  DEFAULT_PRE_TEST_MODULES,
} from '../../constants/onboarding.constant';
import { DEFAULT_FOCUS_AREA_OPTIONS } from '../../constants/focus-area.constant';
import { OnboardingStepDots } from './OnboardingStepDots';
import { OnboardingTopBar } from './OnboardingTopBar';
import {
  ExamDateStep,
  MANUAL_EXAM_DATE_ID,
  UNDECIDED_EXAM_DATE_ID,
  type ExamDateOption,
} from './steps/ExamDateStep';
import { FocusAreaStep, type FocusAreaOption } from './steps/FocusAreaStep';
import { GoalLevelStep, type GoalLevelOption } from './steps/GoalLevelStep';
import { StartingPointStep, type PreTestModule } from './steps/StartingPointStep';

export type OnboardingOutcome = {
  examDateId: string;
  goalLevelId: string;
  /** `null` when `examDateId` is `'undecided'` — resolved from `examDateOptions` otherwise. */
  targetExamDate: string | null;
  /** Resolved from `goalLevelOptions` — the numeric level backing `goalLevelId`. */
  goalLevel: number;
  startedPreTest: boolean;
  /** Only populated when the student skipped the pre-test and picked focus areas manually. */
  focusAreaIds: string[];
};

export interface OnboardingWizardProps {
  logoLabel?: string;
  examDateOptions?: ExamDateOption[];
  goalLevelOptions?: GoalLevelOption[];
  preTestModules?: PreTestModule[];
  focusAreaOptions?: FocusAreaOption[];
  /**
   * Fires when the student either starts the pre-test (from step 3, without visiting step 4) or
   * finishes manually picking focus areas (step 4, reached only via "Skip for Now") — the
   * wizard's exit point either way.
   */
  onComplete?: (outcome: OnboardingOutcome) => void | Promise<void>;
}

/**
 * Step 4 (Focus Area) only exists on the "Skip for Now" branch — taking the pre-test exits the
 * wizard directly from step 3 — but the shared top bar always counts against 4 so the "Skip for
 * Now" path's step indicator reads "4/4" rather than jumping from "3/3".
 */
const TOTAL_STEPS = 4;

/**
 * @description Single-screen onboarding wizard for new students: exam date → target level →
 * pre-test starting point, with an optional 4th step for manually picking focus areas on the
 * "Skip for Now" branch. All steps live in one component and swap in place with a
 * direction-aware slide/fade rather than routing between pages, so state (selections, scroll
 * position) never resets between steps. Taking the pre-test exits the wizard directly from step
 * 3 into a separate `PreAssessmentQuiz` flow; skipping advances to step 4 and exits from there
 * once the student taps "Create My Roadmap". The host handles persisting the selected exam goal
 * before leaving onboarding.
 * @param props - Optional data overrides and the completion callback.
 */
export function OnboardingWizard({
  logoLabel = 'TOPSPREP',
  examDateOptions = DEFAULT_EXAM_DATE_OPTIONS,
  goalLevelOptions = DEFAULT_GOAL_LEVEL_OPTIONS,
  preTestModules = DEFAULT_PRE_TEST_MODULES,
  focusAreaOptions = DEFAULT_FOCUS_AREA_OPTIONS,
  onComplete,
}: OnboardingWizardProps): React.JSX.Element {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [examDateId, setExamDateId] = useState<string | null>(null);
  const [manualExamDate, setManualExamDate] = useState('');
  const [goalLevelId, setGoalLevelId] = useState<string | null>(null);
  const [focusAreaIds, setFocusAreaIds] = useState<string[]>([]);
  const [isCompleting, setIsCompleting] = useState(false);
  const [completionError, setCompletionError] = useState<string | null>(null);
  const completionInProgress = useRef(false);

  function goTo(nextStep: number, dir: 'forward' | 'backward'): void {
    setDirection(dir);
    setStep(nextStep);
  }

  function resolveOutcomeFields(): { targetExamDate: string | null; goalLevel: number } | null {
    if (!examDateId || !goalLevelId) return null;
    const goalOption = goalLevelOptions.find((option) => option.id === goalLevelId);
    if (!goalOption) return null;
    const targetExamDate =
      examDateId === UNDECIDED_EXAM_DATE_ID
        ? null
        : examDateId === MANUAL_EXAM_DATE_ID
          ? manualExamDate || null
          : (examDateOptions.find((option) => option.id === examDateId)?.isoDate ?? null);
    return { targetExamDate, goalLevel: goalOption.level };
  }

  async function completeOnboarding(outcome: OnboardingOutcome): Promise<void> {
    if (!onComplete || completionInProgress.current) return;
    completionInProgress.current = true;
    setIsCompleting(true);
    setCompletionError(null);
    try {
      await onComplete(outcome);
    } catch {
      setCompletionError("We couldn't save your exam goal. Please try again.");
    } finally {
      completionInProgress.current = false;
      setIsCompleting(false);
    }
  }

  function handleTakePreTest(): void {
    const resolved = resolveOutcomeFields();
    if (!examDateId || !goalLevelId || !resolved) return;
    void completeOnboarding({
      examDateId,
      goalLevelId,
      ...resolved,
      startedPreTest: true,
      focusAreaIds: [],
    });
  }

  function toggleFocusArea(id: string): void {
    setFocusAreaIds((previous) =>
      previous.includes(id) ? previous.filter((existing) => existing !== id) : [...previous, id],
    );
  }

  function handleCreateRoadmap(): void {
    const resolved = resolveOutcomeFields();
    if (!examDateId || !goalLevelId || !resolved) return;
    void completeOnboarding({
      examDateId,
      goalLevelId,
      ...resolved,
      startedPreTest: false,
      focusAreaIds,
    });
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
                manualExamDate={manualExamDate}
                onSelect={setExamDateId}
                onManualExamDateChange={setManualExamDate}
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
                onTakePreTest={handleTakePreTest}
                onSkip={() => goTo(4, 'forward')}
                isCompleting={isCompleting}
              />
            ) : null}

            {step === 4 ? (
              <FocusAreaStep
                options={focusAreaOptions}
                selectedIds={focusAreaIds}
                onToggle={toggleFocusArea}
                onCreateRoadmap={handleCreateRoadmap}
                isCompleting={isCompleting}
              />
            ) : null}
          </div>

          {completionError ? (
            <p role="alert" className="mt-4 text-center text-sm text-[#ef4444]">
              {completionError}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
