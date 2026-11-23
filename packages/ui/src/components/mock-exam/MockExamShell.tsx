'use client';

import type {
  MockExamAnswer,
  MockExamMeta,
  MockExamQuestion as MockExamQuestionData,
  PracticalCodeLanguage,
} from '@topsprep/types';
import { PRACTICAL_CODE_LANGUAGES } from '@topsprep/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createFlushRegistry } from '../diagram/flush-registry';
import type { QuestionReport } from '../shared/ReportQuestionLink';
import { EXAM_DEFAULT_ZOOM } from '../exam/ExamZoomControl';
import { useExamTools } from '../exam/useExamTools';
import { MockExamHeader } from './MockExamHeader';
import { MockExamExitModal, MockExamSubmitModal } from './MockExamModals';
import { MockExamModuleTabs } from './MockExamModuleTabs';
import type { AnswerSaveState } from './MockExamQuestionPanels';
import { MockExamQuestion } from './MockExamQuestionPanels';
import { groupQuestionsBySubject, MockExamSidebar } from './MockExamSidebar';

const AUTOSAVE_DEBOUNCE_MS = 600;

/** A saved language string narrowed to a supported one — python when missing or unknown. */
function asCodeLanguage(value: string | undefined): PracticalCodeLanguage {
  return (PRACTICAL_CODE_LANGUAGES as readonly string[]).includes(value ?? '')
    ? (value as PracticalCodeLanguage)
    : 'python';
}

export interface MockExamShellProps {
  /** Mirrors TanStack Query's `status` for the attempt fetch — the shell renders a matching
   *  layout-shaped skeleton or an error-plus-retry panel instead of the real content. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  readonly meta: MockExamMeta;
  readonly questions: MockExamQuestionData[];
  /** Keyed by question id — absent entries are unanswered. */
  readonly answers: Record<string, MockExamAnswer>;
  readonly flaggedQuestionIds: readonly string[];
  readonly remainingSeconds: number;

  /** Fires (already debounced by this shell) whenever the current question's answer settles. */
  readonly onAnswerChange: (
    questionId: string,
    value: string,
    language?: PracticalCodeLanguage,
  ) => void;
  /** Save status of the question currently being edited — drives the "Saving…/Saved" indicator. */
  readonly answerSaveState: AnswerSaveState;
  readonly onToggleFlag: (questionId: string) => void;

  readonly onExitConfirmed: () => void;
  readonly onSubmitExam: () => void;
  readonly submitting: boolean;

  /** Runs scratch code for the footer's Compiler tool and resolves to the text to show as its
   *  output. Never tied to a question or graded. */
  readonly runScratchCode: (language: string, sourceCode: string) => Promise<string>;
  /** Sends a "Report this question" report for the given question; the link is hidden when
   *  omitted. */
  readonly onReportQuestion?: (
    questionId: string,
    questionNumber: number,
    report: QuestionReport,
  ) => Promise<void>;
}

/**
 * @description The Mock Exam test interface (prototype `isExam`, mock mode; SCREEN_SPECS.md §S8):
 * header (timer, zoom, test date, session no.), the left question list + tracking table, the
 * dotted problem-solving area, the right-edge M1–M4 tabs, and a footer with the Diagram tool
 * (docked under the question area), Previous/Next and
 * End session. Owns the current index, text size, the
 * exit/submit dialogs and the debounced autosave draft for the question on screen. End session submits
 * straight away when everything is answered and asks first otherwise. Answer persistence, flag persistence, and
 * submission are all delegated to the caller via props — this component never calls an API
 * directly.
 */
export function MockExamShell({
  status,
  error,
  onRetry,
  meta,
  questions,
  answers,
  flaggedQuestionIds,
  remainingSeconds,
  onAnswerChange,
  answerSaveState,
  onToggleFlag,
  onExitConfirmed,
  onSubmitExam,
  submitting,
  runScratchCode,
  onReportQuestion,
}: MockExamShellProps): React.JSX.Element {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(EXAM_DEFAULT_ZOOM);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [draft, setDraft] = useState('');
  // Code answers only: the language the draft is saved with.
  const [draftLanguage, setDraftLanguage] = useState<PracticalCodeLanguage>('python');
  const tools = useExamTools(runScratchCode, ['diagram']);

  const debounceHandle = useRef<ReturnType<typeof setTimeout> | null>(null);
  // The diagram canvas registers here so a submit can force out an edit still inside its debounce.
  const diagramFlush = useRef(createFlushRegistry()).current;
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] as MockExamQuestionData | undefined;
  const groups = useMemo(() => groupQuestionsBySubject(questions), [questions]);

  // Only actually saves if there's a pending debounced edit — navigating away from a question
  // nobody touched must not re-save its unchanged value (that would needlessly flip the save
  // indicator to "Saved" for a question the student never answered).
  const flushPendingSave = (questionId: string, value: string): void => {
    if (!debounceHandle.current) return;
    clearTimeout(debounceHandle.current);
    debounceHandle.current = null;
    onAnswerChange(questionId, value, languageFor(questionId));
  };

  /** Hands over every edit still waiting to be saved — the typed draft and the diagram canvas's
   *  debounced edit — so a submit never leaves the student's last change behind. */
  function flushEverythingPending(): void {
    if (currentQuestion) flushPendingSave(currentQuestion.id, draft);
    diagramFlush.flushAll();
  }

  /** Only code answers carry a language — `undefined` for every other type. */
  function languageFor(questionId: string): PracticalCodeLanguage | undefined {
    return questions.find((question) => question.id === questionId)?.type === 'code'
      ? draftLanguage
      : undefined;
  }

  // Re-sync the draft whenever the visible question changes, and flush any not-yet-fired
  // autosave for the question being left so a fast Next/Previous never drops an edit. Also resets
  // the displayed save indicator to idle, since `answerSaveState` reflects the parent's mutation
  // status globally — without this, a previous question's "Saved" would flash on a fresh,
  // untouched question until this one triggers its own save.
  const [displaySaveState, setDisplaySaveState] = useState<AnswerSaveState>('idle');
  useEffect(() => {
    if (!currentQuestion) return;
    setDraft(answers[currentQuestion.id]?.value ?? '');
    setDraftLanguage(asCodeLanguage(answers[currentQuestion.id]?.language));
    setDisplaySaveState('idle');
    return () => {
      if (debounceHandle.current) clearTimeout(debounceHandle.current);
    };
  }, [currentQuestion?.id]);

  useEffect(() => {
    setDisplaySaveState(answerSaveState);
  }, [answerSaveState]);

  // Time's up: hand over any unsaved edit now. This child effect runs before the parent's
  // auto-submit effect in the same commit, so the edit is queued before the submit flushes.
  useEffect(() => {
    if (remainingSeconds === 0) flushEverythingPending();
  }, [remainingSeconds]);

  if (status === 'pending') return <MockExamShellSkeleton />;
  if (status === 'error') {
    return <MockExamShellError error={error ?? null} onRetry={onRetry} />;
  }
  if (!currentQuestion) return <MockExamShellSkeleton />;

  const answeredIndexes = new Set(
    questions.reduce<number[]>((indexes, question, index) => {
      if ((answers[question.id]?.value ?? '').trim().length > 0) indexes.push(index);
      return indexes;
    }, []),
  );
  const flaggedIndexes = new Set(
    questions.reduce<number[]>((indexes, question, index) => {
      if (flaggedQuestionIds.includes(question.id)) indexes.push(index);
      return indexes;
    }, []),
  );
  const unansweredCount = totalQuestions - answeredIndexes.size;

  function jumpTo(index: number): void {
    const clamped = Math.max(0, Math.min(totalQuestions - 1, index));
    if (clamped === currentIndex || !currentQuestion) return;
    flushPendingSave(currentQuestion.id, draft);
    setCurrentIndex(clamped);
  }

  function handleDraftChange(value: string): void {
    setDraft(value);
    if (!currentQuestion) return;
    if (debounceHandle.current) clearTimeout(debounceHandle.current);
    debounceHandle.current = setTimeout(() => {
      debounceHandle.current = null;
      onAnswerChange(currentQuestion.id, value, languageFor(currentQuestion.id));
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  /** A language switch saves straight away, together with the code as it stands. */
  function handleLanguageChange(language: PracticalCodeLanguage): void {
    setDraftLanguage(language);
    if (!currentQuestion) return;
    if (debounceHandle.current) clearTimeout(debounceHandle.current);
    debounceHandle.current = null;
    onAnswerChange(currentQuestion.id, draft, language);
  }

  function handleSubmitConfirmed(): void {
    flushEverythingPending();
    onSubmitExam();
  }

  function requestFinish(): void {
    if (unansweredCount > 0) {
      setSubmitModalOpen(true);
      return;
    }
    handleSubmitConfirmed();
  }

  const navButtonClass =
    'h-9 shrink-0 rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-3.5 text-[12px] whitespace-nowrap sm:px-[18px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-pb-surface';

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface text-[13px] text-pb-ink">
      <MockExamHeader
        remainingSeconds={remainingSeconds}
        totalSeconds={meta.totalSeconds}
        startedAt={meta.startedAt}
        sessionNumber={meta.sessionNumber}
        zoomLevel={zoomLevel}
        onZoomChange={setZoomLevel}
        onExit={() => setExitModalOpen(true)}
      />

      {/* Columns aside | main | tabs, rows 1fr auto. The question list spans both rows, so it runs
       * the full height of the exam body; the footer sits in row 2 from column 2 to the end,
       * beside the list and under the main column plus the module tabs. Below `lg` there is no
       * list or tabs, so the footer simply spans the one column. */}
      <div className="relative grid min-h-0 flex-1 grid-cols-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[268px_minmax(0,1fr)_60px]">
        <MockExamSidebar
          questions={questions}
          groups={groups}
          currentIndex={currentIndex}
          answeredIndexes={answeredIndexes}
          flaggedIndexes={flaggedIndexes}
          onJumpTo={jumpTo}
        />

        {/* Main column: the question area, with the docked Diagram panel (if open) under
         * it. The panel lives here, not in the footer, so it never covers the list or the tabs. */}
        <div className="flex min-h-0 min-w-0 flex-col lg:col-start-2 lg:row-start-1">
          <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto bg-pb-surface-2 bg-[radial-gradient(rgba(53,53,53,0.1)_1px,transparent_1px)] bg-size-[16px_16px] px-[22px] pt-[18px] pb-[22px]">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[12px] font-bold">Problem solving area</span>
              <span className="text-[12px] text-pb-muted">
                {currentQuestion.subjectCode} · {currentQuestion.subjectName}
              </span>
            </div>
            <MockExamQuestion
              key={currentQuestion.id}
              question={currentQuestion}
              number={currentIndex + 1}
              onReportQuestion={
                onReportQuestion
                  ? (report) => onReportQuestion(currentQuestion.id, currentIndex + 1, report)
                  : undefined
              }
              value={draft}
              onChange={handleDraftChange}
              saveState={displaySaveState}
              onDiagramChange={(questionId, xml) => onAnswerChange(questionId, xml)}
              registerDiagramFlush={diagramFlush.register}
              language={draftLanguage}
              onLanguageChange={handleLanguageChange}
              flagged={flaggedQuestionIds.includes(currentQuestion.id)}
              onToggleFlag={() => onToggleFlag(currentQuestion.id)}
              zoomLevel={zoomLevel}
            />
          </main>

          {tools.docks}
        </div>

        <MockExamModuleTabs
          groups={groups}
          activeCode={currentQuestion.subjectCode}
          onSelect={(group) => jumpTo(group.indexes[0] ?? 0)}
        />

        {/* 16px padding, 8px gap, nowrap buttons — "End session" never clips. Phones: compact
         * "‹" / "›" / "End" labels and no divider, so the row fits a 375px screen. */}
        <footer className="relative col-span-full flex items-center gap-2 border-t border-pb-border bg-pb-surface p-4 lg:col-span-1 lg:col-start-2 lg:col-end-[-1] lg:row-start-2">
          <div className="hidden md:block">{tools.buttons}</div>
          <div className="flex-1" />
          <button
            type="button"
            onClick={() => jumpTo(currentIndex - 1)}
            disabled={currentIndex === 0}
            className={navButtonClass}
            aria-label="Previous question"
          >
            <span aria-hidden="true" className="sm:hidden">
              ‹
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              ‹ Previous
            </span>
          </button>
          <button
            type="button"
            onClick={() => jumpTo(currentIndex + 1)}
            disabled={currentIndex === totalQuestions - 1}
            className={navButtonClass}
            aria-label="Next question"
          >
            <span aria-hidden="true" className="sm:hidden">
              ›
            </span>
            <span aria-hidden="true" className="hidden sm:inline">
              Next ›
            </span>
          </button>
          <span className="mx-1 hidden h-[22px] w-px bg-pb-border sm:block" />
          <button
            type="button"
            onClick={requestFinish}
            disabled={submitting}
            className="h-9 shrink-0 rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-5 text-[12px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:border-pb-red-700 hover:bg-pb-red-700 disabled:cursor-not-allowed disabled:opacity-60 max-sm:px-4"
          >
            {submitting ? (
              'Submitting…'
            ) : (
              <>
                <span className="sm:hidden">End</span>
                <span className="hidden sm:inline">End session</span>
              </>
            )}
          </button>
        </footer>
      </div>

      {tools.popover}

      <MockExamExitModal
        open={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
        onConfirm={() => {
          setExitModalOpen(false);
          onExitConfirmed();
        }}
      />

      <MockExamSubmitModal
        open={submitModalOpen}
        onClose={() => setSubmitModalOpen(false)}
        onConfirm={handleSubmitConfirmed}
        unansweredCount={unansweredCount}
        submitting={submitting}
      />
    </div>
  );
}

function MockExamShellSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface" aria-busy="true">
      <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 sm:px-6">
        <div className="h-1.5 flex-1 animate-pulse rounded-full bg-pb-surface-3" />
        <div className="h-5 w-16 shrink-0 animate-pulse rounded bg-pb-surface-3" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 justify-center px-4 py-8 sm:px-6">
          <div className="flex w-full max-w-[1000px] flex-col gap-5">
            <div className="flex flex-col gap-5 rounded-2xl border border-pb-border bg-pb-surface p-7">
              <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
              <div className="flex flex-col gap-3">
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="h-12 animate-pulse rounded-xl bg-pb-surface-2" />
                ))}
              </div>
            </div>
          </div>
        </div>
        <div className="hidden w-[200px] shrink-0 border-l border-pb-border bg-pb-surface p-4 lg:block">
          <div className="h-4 w-20 animate-pulse rounded bg-pb-surface-3" />
          <div className="mt-6 grid grid-cols-5 gap-1.5">
            {Array.from({ length: 10 }, (_, index) => (
              <div key={index} className="aspect-square animate-pulse rounded-md bg-pb-surface-3" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function MockExamShellError({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-pb-surface px-6 text-center">
      <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load this exam</p>
      <p className="max-w-[360px] text-xs text-pb-muted">
        {error?.message ?? 'Something went wrong while reaching the exam service.'}
      </p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-1 rounded-xl bg-pb-action px-5 py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-action-hover active:scale-95"
      >
        Retry
      </button>
    </div>
  );
}
