'use client';

import { useQuery } from '@tanstack/react-query';
import { PRE_ASSESSMENT_IDK_CHOICE, type PreAssessmentQuestion } from '@topsprep/types';
import {
  EXAM_DEFAULT_ZOOM,
  ExamMcqQuestion,
  ExamQuestionDots,
  ExamShell,
  ExamToolsMenu,
  PbButton,
  PbDialog,
  useSessionIdentity,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { runScratchCode } from '../../lib/mock-exam-api';
import {
  PreAssessmentApiError,
  fetchPreAssessment,
  submitPreAssessment,
} from '../../lib/pre-assessment-api';
import {
  addTime,
  clearProgress,
  progressStorageKey,
  readProgress,
  toSubmitResponses,
  writeProgress,
  type PreAssessmentProgress,
} from '../../lib/pre-assessment-progress';
import { QuestionClock, type ClockCharge } from '../../lib/question-clock';
import { reportQuestion } from '../../lib/report-question';

const EXAM_TITLE = 'Diagnostic assessment';
const NEXT_STEP = '/roadmap';
const IDK_OPTION = { id: PRE_ASSESSMENT_IDK_CHOICE, text: "I don't know" };

function tabStorage(): Storage | null {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

/**
 * Diagnostic (Pre-Assessment) — SCREEN_SPECS.md §S7b in the full-screen exam frame. Loads this
 * student's 20 shuffled questions from `GET /student/pre-assessment` (the content bank's question
 * file; answer keys never reach the browser), shows each with its code block or Mermaid diagram
 * and an "I don't know" choice, times each question while it's on screen, keeps choices and times
 * in tab storage across a refresh, and submits once for server-side grading — which seeds the
 * Knowledge Map and Study Plan (SRS UC-2.1). No feedback is shown.
 */
export default function PreAssessmentPage(): React.JSX.Element {
  const router = useRouter();
  const identity = useSessionIdentity();
  const viewQuery = useQuery({
    queryKey: ['pre-assessment'],
    queryFn: ({ signal }) => fetchPreAssessment(signal),
    retry: false,
  });

  const view = viewQuery.data;
  const questions: PreAssessmentQuestion[] = view?.status === 'not-started' ? view.questions : [];
  const storageKey =
    view?.status === 'not-started' && identity
      ? progressStorageKey(identity.email, view.version)
      : null;

  const [progress, setProgress] = useState<PreAssessmentProgress>({ choices: {}, timesMs: {} });
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flaggedIds, setFlaggedIds] = useState<Set<string>>(new Set());
  const [zoom, setZoom] = useState(EXAM_DEFAULT_ZOOM);
  const [finishOpen, setFinishOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [canStartOver, setCanStartOver] = useState(false);
  const clock = useRef(new QuestionClock());

  // Restore saved progress once the storage key is known (React's "adjust state during render"
  // pattern — no effect needed).
  if (storageKey && loadedKey !== storageKey) {
    setLoadedKey(storageKey);
    setProgress(readProgress(tabStorage(), storageKey));
  }

  const question = questions[currentIndex];
  const firstQuestionId = questions[0]?.id ?? null;

  /** Adds time the clock charged to a question. Called from handlers and listeners only. */
  const charge = useCallback((entry: ClockCharge | null): void => {
    if (!entry) return;
    setProgress((previous) => ({
      ...previous,
      timesMs: addTime(previous.timesMs, entry.questionId, entry.ms),
    }));
  }, []);

  // Start timing the first question once the set loads — nothing is owed yet, so no state update.
  useEffect(() => {
    if (firstQuestionId) clock.current.switchTo(firstQuestionId, Date.now());
  }, [firstQuestionId]);

  // Stop the clock while the tab is hidden (time in another app isn't counted).
  useEffect(() => {
    function handleVisibility(): void {
      if (document.visibilityState === 'hidden') charge(clock.current.pause(Date.now()));
      else clock.current.resume(Date.now());
    }
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [charge]);

  // Mirror progress to tab storage so a refresh keeps it.
  useEffect(() => {
    if (storageKey && loadedKey === storageKey) writeProgress(tabStorage(), storageKey, progress);
  }, [progress, storageKey, loadedKey]);

  // Already taken → continue onboarding.
  useEffect(() => {
    if (view?.status === 'completed') router.replace(NEXT_STEP);
  }, [view?.status, router]);

  /** Moves to a question, charging the time spent on the one being left. */
  function jumpTo(index: number): void {
    const next = Math.max(0, Math.min(questions.length - 1, index));
    if (next === currentIndex) return;
    charge(clock.current.switchTo(questions[next]?.id ?? null, Date.now()));
    setCurrentIndex(next);
  }

  // Enter moves to the next question, or asks to finish on the last one. No dependency array:
  // it re-subscribes each render so it always calls the current `jumpTo`.
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Enter' || finishOpen || questions.length === 0) return;
      const target = event.target as HTMLElement | null;
      // Also skip keys inside a dialog (e.g. "Report this question"), which owns its own Enter.
      if (target?.closest('input, textarea, select, [contenteditable="true"], [role="dialog"]')) {
        return;
      }
      event.preventDefault();
      if (currentIndex >= questions.length - 1) setFinishOpen(true);
      else jumpTo(currentIndex + 1);
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  });

  function toggleFlag(questionId: string): void {
    setFlaggedIds((previous) => {
      const next = new Set(previous);
      if (next.has(questionId)) next.delete(questionId);
      else next.add(questionId);
      return next;
    });
  }

  /** Discards saved answers and times, returns to question 1 and reloads the questions. */
  function startOver(): void {
    if (storageKey) clearProgress(tabStorage(), storageKey);
    setProgress({ choices: {}, timesMs: {} });
    setFlaggedIds(new Set());
    setCurrentIndex(0);
    setSubmitError(null);
    setCanStartOver(false);
    clock.current.switchTo(questions[0]?.id ?? null, Date.now());
    void viewQuery.refetch();
  }

  async function finish(): Promise<void> {
    if (view?.status !== 'not-started') return;
    setFinishing(true);
    setSubmitError(null);
    setCanStartOver(false);
    const owed = clock.current.pause(Date.now());
    const final: PreAssessmentProgress = owed
      ? { ...progress, timesMs: addTime(progress.timesMs, owed.questionId, owed.ms) }
      : progress;
    try {
      await submitPreAssessment({ version: view.version, responses: toSubmitResponses(final) });
      if (storageKey) clearProgress(tabStorage(), storageKey);
      router.push(NEXT_STEP);
    } catch (error) {
      if (
        error instanceof PreAssessmentApiError &&
        error.code === 'PRE_ASSESSMENT_ALREADY_COMPLETED'
      ) {
        if (storageKey) clearProgress(tabStorage(), storageKey);
        router.push(NEXT_STEP);
        return;
      }
      if (
        error instanceof PreAssessmentApiError &&
        error.code === 'PRE_ASSESSMENT_VERSION_CHANGED'
      ) {
        if (storageKey) clearProgress(tabStorage(), storageKey);
        setSubmitError('The questions were updated. Reload to start again.');
      } else if (
        error instanceof PreAssessmentApiError &&
        error.status >= 400 &&
        error.status < 500
      ) {
        // 400: a stored choice or question id no longer matches — retrying can't succeed.
        setSubmitError(
          'Some of your saved answers no longer match the questions. Start over to continue.',
        );
        setCanStartOver(true);
      } else {
        setSubmitError("We couldn't submit your answers. Check your connection and try again.");
      }
      charge(owed);
      clock.current.resume(Date.now());
      setFinishing(false);
      setFinishOpen(false);
    }
  }

  const notReviewed =
    viewQuery.error instanceof PreAssessmentApiError &&
    viewQuery.error.code === 'PRE_ASSESSMENT_NOT_REVIEWED';
  if (notReviewed) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-sm font-semibold text-pb-ink">
          The pre-assessment isn&apos;t available yet.
        </p>
        <button
          type="button"
          onClick={() => router.push(NEXT_STEP)}
          className="pb-link text-[12px] font-semibold text-pb-green-700"
        >
          Continue to Study Roadmap
        </button>
      </div>
    );
  }

  const pending = viewQuery.isPending || view?.status === 'completed';
  const failed = viewQuery.isError;
  const answeredIndices = new Set(
    questions.flatMap((item, index) => (progress.choices[item.id] ? [index] : [])),
  );
  const flaggedIndices = new Set(
    questions.flatMap((item, index) => (flaggedIds.has(item.id) ? [index] : [])),
  );
  const unansweredCount = questions.length - answeredIndices.size;

  return (
    <ExamShell
      title={EXAM_TITLE}
      zoomLevel={zoom}
      onZoomChange={setZoom}
      footerStart={<ExamToolsMenu onRunCode={runScratchCode} />}
      footerCenter={
        questions.length > 0 ? (
          <ExamQuestionDots
            total={questions.length}
            currentIndex={currentIndex}
            answered={answeredIndices}
            flagged={flaggedIndices}
            onJumpTo={jumpTo}
          />
        ) : null
      }
      footerEnd={
        <button
          type="button"
          onClick={() => setFinishOpen(true)}
          disabled={pending || failed}
          className="h-9 rounded-full border-[1.5px] border-pb-green-700 bg-pb-green-700 px-5 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:border-pb-green-800 hover:bg-pb-green-800"
        >
          Finish session
        </button>
      }
    >
      {view?.status === 'not-started' && view.unreviewed ? (
        <p
          role="status"
          className="bg-pb-red-50 px-4 py-2 text-center text-[12px] font-semibold text-pb-red-700"
        >
          Unreviewed questions — development only
        </p>
      ) : null}
      {submitError ? (
        <div role="alert" className="flex flex-col items-center gap-2 px-6 pt-4 text-center">
          <p className="text-[13px] font-semibold text-pb-red-600">{submitError}</p>
          {canStartOver ? (
            <PbButton variant="secondary" onClick={startOver}>
              Start over
            </PbButton>
          ) : null}
        </div>
      ) : null}

      {pending ? (
        <div
          className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-6 pt-7"
          aria-busy="true"
        >
          <div className="h-10 w-48 animate-pulse rounded-xl bg-pb-surface-3" />
          <div className="h-16 animate-pulse rounded-xl bg-pb-surface-3" />
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-12 animate-pulse rounded-[14px] bg-pb-surface-3" />
          ))}
        </div>
      ) : failed || !question ? (
        <div className="flex flex-col items-center gap-3 px-6 py-16 text-center" role="alert">
          <p className="text-[15px] font-bold text-pb-ink">
            We couldn&apos;t load the Diagnostic. Check your connection and try again.
          </p>
          <PbButton variant="secondary" onClick={() => void viewQuery.refetch()}>
            Retry
          </PbButton>
        </div>
      ) : (
        <ExamMcqQuestion
          key={question.id}
          domainCode={question.domain}
          eyebrow="Pre-assessment"
          questionNumber={currentIndex + 1}
          typeLabel="Multiple choice"
          points={question.points}
          prompt={question.stem}
          code={question.code}
          diagram={question.diagram}
          options={question.options}
          extraOption={IDK_OPTION}
          selectedOptionId={progress.choices[question.id] ?? null}
          onSelect={(choice) =>
            setProgress((previous) => ({
              ...previous,
              choices: { ...previous.choices, [question.id]: choice },
            }))
          }
          flagged={flaggedIds.has(question.id)}
          onToggleFlag={() => toggleFlag(question.id)}
          onReportQuestion={(report) =>
            reportQuestion('Pre-assessment', question.id, currentIndex + 1, report)
          }
          zoomLevel={zoom}
          onPrevious={() => jumpTo(currentIndex - 1)}
          // On the last question the button reads "Finish" and opens the same confirm dialog as
          // the footer's "Finish session" button (and the Enter key).
          onNext={() =>
            currentIndex >= questions.length - 1 ? setFinishOpen(true) : jumpTo(currentIndex + 1)
          }
          isFirst={currentIndex === 0}
          isLast={currentIndex === questions.length - 1}
        />
      )}

      <PbDialog
        open={finishOpen}
        onClose={() => (finishing ? undefined : setFinishOpen(false))}
        title="Finish this session?"
        description={
          unansweredCount > 0
            ? `You have ${unansweredCount} unanswered question${unansweredCount === 1 ? '' : 's'}. Unanswered questions score 0, and you can't change your answers after finishing.`
            : "You've answered every question. You can't change your answers after finishing."
        }
        footer={
          <>
            <PbButton variant="secondary" disabled={finishing} onClick={() => setFinishOpen(false)}>
              Keep going
            </PbButton>
            <PbButton variant="green" busy={finishing} onClick={() => void finish()}>
              {finishing ? 'Finishing…' : 'Finish session'}
            </PbButton>
          </>
        }
      />
    </ExamShell>
  );
}
