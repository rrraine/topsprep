'use client';

import { useState } from 'react';
import type { SchoolSuggestion } from '@topsprep/types';
import {
  DEFAULT_EXAM_DATE_OPTIONS,
  DEFAULT_GOAL_LEVEL_OPTIONS,
} from '../../constants/onboarding.constant';
import { DEFAULT_FOCUS_AREA_OPTIONS } from '../../constants/focus-area.constant';
import { PbDotGrid } from '../pebble/PbDotGrid';
import { OnboardingTopBar } from './OnboardingTopBar';
import { isExamDateChoiceComplete, resolveExamDateChoice } from './ExamDateChoices';
import { ExamDateStep, type ExamDateOption } from './steps/ExamDateStep';
import { FocusAreaStep, type FocusAreaOption } from './steps/FocusAreaStep';
import { GoalLevelStep, type GoalLevelOption } from './steps/GoalLevelStep';
import { SchoolRegionStep } from './steps/SchoolRegionStep';
import { StartingPointStep } from './steps/StartingPointStep';

export type OnboardingOutcome = {
  examDateId: string;
  goalLevelId: string;
  /** `null` when `examDateId` is `'undecided'`; the entered date for `'custom'`; resolved from
   * `examDateOptions` otherwise. */
  targetExamDate: string | null;
  /** Resolved from `goalLevelOptions` — the numeric level backing `goalLevelId`. */
  goalCompetencyLevel: number;
  /** Trimmed; `null` when left blank or skipped. */
  school: string | null;
  /** Set only when `school` is an unmodified pick from `onSchoolQuery`'s suggestions — `null` for
   *  free-typed/fallback text (the host resolves that case server-side). */
  schoolId: string | null;
  /** A `PH_REGIONS` code; `null` when not picked or skipped. */
  region: string | null;
  startedPreTest: boolean;
  /** Only populated when the student skipped the pre-test and picked focus areas manually. */
  focusAreaIds: string[];
};

export interface OnboardingWizardProps {
  examDateOptions?: ExamDateOption[];
  goalLevelOptions?: GoalLevelOption[];
  focusAreaOptions?: FocusAreaOption[];
  /**
   * Fires when the student either starts the pre-test (from step 4, without visiting step 5) or
   * finishes manually picking focus areas (step 5, reached only via "Skip for Now") — the
   * wizard's exit point either way.
   */
  onComplete?: (outcome: OnboardingOutcome) => void;
  /** Step 3's school suggest lookup (`GET /student/schools/suggest` or equivalent). Defaults to
   *  returning no suggestions, so a host that doesn't wire this up just gets plain free-text entry. */
  onSchoolQuery?: (query: string) => Promise<SchoolSuggestion[]>;
}

async function noSchoolSuggestions(): Promise<SchoolSuggestion[]> {
  return [];
}

/** The displayed step total ("Step N of 4") — internal step 5 (Focus Area, the "Skip for Now"
 * branch) shows the same "Step 4 of 4" as step 4's diagnostic, since they're two branches of the
 * same displayed step, not sequential ones. */
const DISPLAY_TOTAL_STEPS = 4;

/**
 * @description Single-screen onboarding wizard for new students: exam date → target level →
 * school and region (optional) → pre-test starting point, with an optional 5th step for manually
 * picking focus areas on the "Skip for Now" branch. All steps live in one component and swap in
 * place with a direction-aware slide/fade rather than routing between pages, so state
 * (selections, scroll position) never resets between steps. Taking the pre-test exits the wizard
 * directly from step 4 into a separate `PreAssessmentQuiz` flow; skipping advances to step 5 and
 * exits from there once the student taps "Create My Roadmap". The wizard itself saves nothing —
 * the host persists `OnboardingOutcome` in `onComplete`.
 * @param props - Optional data overrides and the completion callback.
 */
export function OnboardingWizard({
  examDateOptions = DEFAULT_EXAM_DATE_OPTIONS,
  goalLevelOptions = DEFAULT_GOAL_LEVEL_OPTIONS,
  focusAreaOptions = DEFAULT_FOCUS_AREA_OPTIONS,
  onComplete,
  onSchoolQuery = noSchoolSuggestions,
}: OnboardingWizardProps): React.JSX.Element {
  const [step, setStep] = useState(1);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [examDateId, setExamDateId] = useState<string | null>(null);
  const [customExamDate, setCustomExamDate] = useState<string | null>(null);
  const [goalLevelId, setGoalLevelId] = useState<string | null>(null);
  const [focusAreaIds, setFocusAreaIds] = useState<string[]>([]);
  const [school, setSchool] = useState('');
  // `null` whenever `school` is free-typed/fallback text, rather than an unmodified pick.
  const [schoolId, setSchoolId] = useState<string | null>(null);
  const [region, setRegion] = useState('');

  function handleSchoolChange(next: string): void {
    setSchool(next);
    setSchoolId(null);
  }

  function handleSchoolSelect(option: SchoolSuggestion): void {
    setSchool(option.name);
    setSchoolId(option.id);
  }

  function goTo(nextStep: number, dir: 'forward' | 'backward'): void {
    setDirection(dir);
    setStep(nextStep);
  }

  function resolveOutcomeFields(): {
    targetExamDate: string | null;
    goalCompetencyLevel: number;
    school: string | null;
    schoolId: string | null;
    region: string | null;
  } | null {
    if (!goalLevelId || !isExamDateChoiceComplete(examDateId, customExamDate)) return null;
    const goalOption = goalLevelOptions.find((option) => option.id === goalLevelId);
    if (!goalOption) return null;
    const targetExamDate = resolveExamDateChoice(examDateOptions, examDateId, customExamDate);
    const trimmedSchool = school.trim();
    return {
      targetExamDate,
      goalCompetencyLevel: goalOption.level,
      school: trimmedSchool || null,
      // A pick only still counts once the text hasn't since been edited away from it.
      schoolId: trimmedSchool && schoolId ? schoolId : null,
      region: region || null,
    };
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
    <div className="relative flex min-h-screen w-full justify-center bg-pb-surface px-6 pt-12 pb-16">
      <PbDotGrid />
      <div className="relative flex w-full max-w-[520px] flex-col gap-9">
        <OnboardingTopBar
          currentStep={displayStep}
          totalSteps={DISPLAY_TOTAL_STEPS}
          onBack={step > 1 ? () => goTo(step - 1, 'backward') : undefined}
        />

        <div>
          <div key={step} className={animationClass}>
            {step === 1 ? (
              <ExamDateStep
                options={examDateOptions}
                selectedId={examDateId}
                onSelect={setExamDateId}
                customDate={customExamDate}
                onCustomDateChange={setCustomExamDate}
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
              <SchoolRegionStep
                school={school}
                onSchoolChange={handleSchoolChange}
                onSchoolSelect={handleSchoolSelect}
                onSchoolQuery={onSchoolQuery}
                region={region}
                onRegionChange={setRegion}
                onContinue={() => goTo(4, 'forward')}
                onSkip={() => {
                  setSchool('');
                  setSchoolId(null);
                  setRegion('');
                  goTo(4, 'forward');
                }}
              />
            ) : null}

            {step === 4 ? (
              <StartingPointStep
                onTakePreTest={handleTakePreTest}
                onSkip={() => goTo(5, 'forward')}
              />
            ) : null}

            {step === 5 ? (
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
