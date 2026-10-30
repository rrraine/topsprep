'use client';

import { useState } from 'react';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
} from '../../constants/onboarding.constant';
import { DEFAULT_FOCUS_AREA_OPTIONS } from '../../constants/focus-area.constant';
import { OnboardingTopBar } from './OnboardingTopBar';
import { ExamDateStep, UNDECIDED_EXAM_DATE_ID, type ExamDateOption } from './steps/ExamDateStep';
import { FocusAreaStep, type FocusAreaOption } from './steps/FocusAreaStep';
import { GoalLevelStep, type GoalLevelOption } from './steps/GoalLevelStep';
import { StartingPointStep } from './steps/StartingPointStep';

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
  examDateOptions?: ExamDateOption[];
  goalLevelOptions?: GoalLevelOption[];
  focusAreaOptions?: FocusAreaOption[];
  /**
   * Fires when the student either starts the pre-test (from step 3, without visiting step 4) or
   * finishes manually picking focus areas (step 4, reached only via "Skip for Now") — the
   * wizard's exit point either way.
   */
  onComplete?: (outcome: OnboardingOutcome) => void;
}

/** The displayed step total (`screenshots/03-06-onboarding-*.jpg`: "Step N of 3") — internal
 * step 4 (Focus Area, the "Skip for Now" branch) shows the same "Step 3 of 3" as step 3's
 * diagnostic, since they're two branches of the same displayed step, not sequential ones. */
const DISPLAY_TOTAL_STEPS = 3;

/**
 * @description Single-screen onboarding wizard for new students: exam date → target level →
 * pre-test starting point, with an optional 4th step for manually picking focus areas on the
 * "Skip for Now" branch. All steps live in one component and swap in place with a
 * direction-aware slide/fade rather than routing between pages, so state (selections, scroll
 * position) never resets between steps. Taking the pre-test exits the wizard directly from step
 * 3 into a separate `PreAssessmentQuiz` flow; skipping advances to step 4 and exits from there
 * once the student taps "Create My Roadmap". Selection and navigation state is all local — this
 * is a UI-only build with no persistence or API calls yet.
 * @param props - Optional data overrides and the completion callback.
 */
export function OnboardingWizard({
  examDateOptions = DEFAULT_EXAM_DATE_OPTIONS,
  goalLevelOptions = DEFAULT_GOAL_LEVEL_OPTIONS,
  focusAreaOptions = DEFAULT_FOCUS_AREA_OPTIONS,
  onComplete,
}: OnboardingWizardProps): React.JSX.Element {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [examDateId, setExamDateId] = useState<string | null>(null);
  const [goalLevelId, setGoalLevelId] = useState<string | null>(null);
  const [focusAreaIds, setFocusAreaIds] = useState<string[]>([]);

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
        : (examDateOptions.find((option) => option.id === examDateId)?.isoDate ?? null);
    return { targetExamDate, goalLevel: goalOption.level };
  }

  function handleTakePreTest(): void {
    const resolved = resolveOutcomeFields();
    if (!examDateId || !goalLevelId || !resolved) return;
    onComplete?.({ examDateId, goalLevelId, ...resolved, startedPreTest: true, focusAreaIds: [] });
  }

  function toggleFocusArea(id: string): void {
    setFocusAreaIds((previous) =>
      previous.includes(id) ? previous.filter((existing) => existing !== id) : [...previous, id],
    );
  }

  function handleCreateRoadmap(): void {
    const resolved = resolveOutcomeFields();
    if (!examDateId || !goalLevelId || !resolved) return;
    onComplete?.({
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

  const displayStep = Math.min(step, DISPLAY_TOTAL_STEPS);

  return (
    <div className="relative flex min-h-screen w-full flex-col overflow-hidden bg-pb-surface">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage: 'radial-gradient(var(--pb-ink) 1.2px, transparent 1.7px)',
          backgroundSize: '26px 26px',
          backgroundPosition: '13px 13px',
        }}
      />

      <div className="relative flex justify-center px-6">
        <div className="w-full max-w-[520px]">
          <OnboardingTopBar
            currentStep={displayStep}
            totalSteps={DISPLAY_TOTAL_STEPS}
            onBack={step > 1 ? () => goTo(step - 1, 'backward') : undefined}
          />
        </div>
      </div>

      <div className="relative flex flex-1 justify-center px-6">
        <div className="w-full max-w-[520px]">
          <div key={step} className={animationClass}>
            {step === 1 ? (
              <ExamDateStep
                options={examDateOptions}
                selectedId={examDateId}
                onSelect={setExamDateId}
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
                onTakePreTest={handleTakePreTest}
                onSkip={() => goTo(4, 'forward')}
              />
            ) : null}

            {step === 4 ? (
              <FocusAreaStep
                options={focusAreaOptions}
                selectedIds={focusAreaIds}
                onToggle={toggleFocusArea}
                onCreateRoadmap={handleCreateRoadmap}
              />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
