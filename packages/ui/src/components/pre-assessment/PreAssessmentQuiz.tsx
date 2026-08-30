'use client';

import { useState } from 'react';
import { DEFAULT_PRE_ASSESSMENT_QUESTIONS } from '../../constants/pre-assessment.constant';
import { OnboardingStepDots } from '../onboarding/OnboardingStepDots';
import { PreAssessmentIntroBanner } from './PreAssessmentIntroBanner';
import { PreAssessmentNavButtons } from './PreAssessmentNavButtons';
import { PreAssessmentQuestionCard, type PreAssessmentQuestion } from './PreAssessmentQuestionCard';
import { PreAssessmentTopBar } from './PreAssessmentTopBar';

export type PreAssessmentAnswers = Record<string, string>;

export interface PreAssessmentQuizProps {
  logoLabel?: string;
  questions?: PreAssessmentQuestion[];
  /** Fires once the student answers the final question and taps through — the quiz's exit point. */
  onComplete?: (answers: PreAssessmentAnswers) => void;
}

/**
 * @description Static, animated Pre-Assessment quiz: a breadcrumb top bar with a live progress
 * line and question counter, a persistent intro banner, one question card at a time with
 * single-select lettered options, a dot progress row, and Previous/Next navigation. All ten
 * questions and their options are a fixed mock set (see `pre-assessment.constant.ts`) — there is
 * no scoring, persistence, or API call here, only local navigation/selection state. Question
 * transitions reuse the onboarding wizard's slide/fade keyframes for a consistent feel.
 * @param props - Optional data/copy overrides and the completion callback.
 */
export function PreAssessmentQuiz({
  logoLabel = 'TOPSPREP',
  questions = DEFAULT_PRE_ASSESSMENT_QUESTIONS,
  onComplete,
}: PreAssessmentQuizProps): React.JSX.Element | null {
  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [answers, setAnswers] = useState<PreAssessmentAnswers>({});

  const placeholderQuestions: PreAssessmentQuestion[] = [
    {
      id: 'ph-1',
      category: 'General',
      prompt: 'Placeholder: choose any option to continue.',
      options: [
        { id: 'a', label: 'Option A' },
        { id: 'b', label: 'Option B' },
      ],
    },
    {
      id: 'ph-2',
      category: 'General',
      prompt: 'Placeholder: pick an answer for this question.',
      options: [
        { id: 'a', label: 'Option A' },
        { id: 'b', label: 'Option B' },
      ],
    },
  ];

  const safeQuestions = questions && questions.length > 0 ? questions : placeholderQuestions;
  const total = safeQuestions.length;
  const currentIndex = Math.min(index, Math.max(0, total - 1));
  const currentQuestion = safeQuestions[currentIndex];
  if (!currentQuestion) return null;
  const currentQuestionId = currentQuestion.id;
  const isLast = currentIndex === total - 1;
  const selectedOptionId = answers[currentQuestionId] ?? null;

  function handleSelectOption(optionId: string): void {
    setAnswers((previous) => ({ ...previous, [currentQuestionId]: optionId }));
  }

  function handlePrevious(): void {
    if (currentIndex === 0) return;
    setDirection('backward');
    setIndex(currentIndex - 1);
  }

  function handleNext(): void {
    if (selectedOptionId === null) return;
    if (isLast) {
      onComplete?.(answers);
      return;
    }
    setDirection('forward');
    setIndex(currentIndex + 1);
  }

  const animationClass =
    direction === 'forward'
      ? 'motion-safe:animate-[onboarding-step-in-forward_280ms_ease-out]'
      : 'motion-safe:animate-[onboarding-step-in-backward_280ms_ease-out]';

  return (
    <div className="flex min-h-screen w-full flex-col bg-cream">
      <PreAssessmentTopBar
        logoLabel={logoLabel}
        pageLabel="Pre-Assessment"
        currentStep={currentIndex + 1}
        totalSteps={total}
      />

      <div className="flex flex-1 justify-center px-6 py-8">
        <div className="flex w-full max-w-[520px] flex-col gap-5">
          <PreAssessmentIntroBanner />

          <div key={currentQuestion.id} className={animationClass}>
            <PreAssessmentQuestionCard
              question={currentQuestion}
              questionNumber={currentIndex + 1}
              totalQuestions={total}
              selectedOptionId={selectedOptionId}
              onSelectOption={handleSelectOption}
            />
          </div>

          <OnboardingStepDots currentStep={currentIndex + 1} totalSteps={total} />

          <PreAssessmentNavButtons
            canGoPrevious={currentIndex > 0}
            onPrevious={handlePrevious}
            nextDisabled={selectedOptionId === null}
            onNext={handleNext}
            nextLabel={isLast ? 'See My Roadmap' : 'Next'}
          />
        </div>
      </div>
    </div>
  );
}
