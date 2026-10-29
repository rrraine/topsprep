'use client';

import type {
  MockExamAnswer,
  MockExamMeta,
  MockExamQuestion as MockExamQuestionData,
  MockExamRunResult,
} from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import type {
  CodeEditorTheme,
  CodeExecutionTab,
  CodeRunOutput,
  CodeRunStatus,
} from '../shared/CodeExecutionPanelSlot';
import { MockExamBanner, MockExamHeader } from './MockExamHeader';
import { MockExamExitModal, MockExamSubmitModal } from './MockExamModals';
import { MockExamModuleTabs } from './MockExamModuleTabs';
import type { AnswerSaveState } from './MockExamQuestionPanels';
import { MockExamQuestion } from './MockExamQuestionPanels';
import { MockExamSidebar, type MockExamSidebarSubject } from './MockExamSidebar';
import { QuestionBottomNav } from '../shared/QuestionBottomNav';

const QUESTION_TYPE_LABEL: Record<MockExamQuestionData['type'], string> = {
  mcq: 'Multiple choice',
  'short-answer': 'Short answer',
  diagramming: 'Performance',
  programming: 'Performance',
};

const AUTOSAVE_DEBOUNCE_MS = 600;
/** Programming and Diagramming get the same wider column Practice/Zen's equivalent templates
 *  use (packages/ui/src/components/practice-zen/{Programming,Diagramming}Practice.tsx) — both
 *  the code editor and the draw.io canvas need more on-screen room than an MCQ/short-answer
 *  question does, so the student can work without needing to pop out to a separate window. */
const STANDARD_CONTENT_MAX_WIDTH = 'max-w-[1000px]';
const WIDE_CONTENT_MAX_WIDTH = 'max-w-[1160px]';

export interface MockExamShellProps {
  /** Mirrors TanStack Query's `status` for the attempt fetch — the shell renders a matching
   *  layout-shaped skeleton or an error-plus-retry panel instead of the real content. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  readonly meta: MockExamMeta;
  readonly questions: MockExamQuestionData[];
  /** Enables the sidebar's module-grouped question list + tracking table + the right-edge module
   *  tabs (`screenshots/15-mock-exam.jpg`) — see `MockExamSidebar`'s doc comment on why this is
   *  optional (real attempts don't carry per-question subject tags yet). */
  readonly subjects?: readonly MockExamSidebarSubject[];
  /** Keyed by question id — absent entries are unanswered. */
  readonly answers: Record<string, MockExamAnswer>;
  readonly flaggedQuestionIds: readonly string[];
  readonly remainingSeconds: number;

  /** Fires (already debounced by this shell) whenever the current question's answer settles. */
  readonly onAnswerChange: (questionId: string, value: string) => void;
  /** Save status of the question currently being edited — drives the "Saving…/Saved" indicator. */
  readonly answerSaveState: AnswerSaveState;
  readonly onToggleFlag: (questionId: string) => void;

  readonly onExitConfirmed: () => void;
  readonly onSubmitExam: () => void;
  readonly submitting: boolean;

  /**
   * Runs the current coding answer through the Execution Service. Resolves with the backend's
   * already-redacted `MockExamRunResult` (design rule #5 — no verdict), or rejects on a
   * transport/service failure so the shell can drop the Run button back to idle.
   */
  readonly runCode: (
    questionId: string,
    language: string,
    source: string,
  ) => Promise<MockExamRunResult>;
  /** Persists the coding answer as the student's final submission for that item (no grading feedback). */
  readonly submitCode: (questionId: string, language: string, source: string) => Promise<void>;
}

interface ProgrammingUiState {
  language: string;
  theme: CodeEditorTheme;
  activeTab: CodeExecutionTab;
  runStatus: CodeRunStatus;
  /** Last resolved run's output for this question — verdict-free. */
  output: CodeRunOutput | null;
}

/** Maps the backend's redacted run result onto the Output tab's view model. Never produces a verdict. */
function toRunOutput(result: MockExamRunResult): CodeRunOutput {
  if (result.queued) return { kind: 'queued' };
  if (result.compileOutput !== null && !result.ran) {
    return { kind: 'compile-error', compileOutput: result.compileOutput };
  }
  return {
    kind: 'ran',
    cases: result.cases.map((runCase) => ({
      name: runCase.name,
      stdout: runCase.stdout,
      stderr: runCase.stderr,
    })),
  };
}

/**
 * @description The Mock Exam shared shell (Figma 520:3490/3717/3896/4105 — header, banner,
 * sidebar, and bottom nav are identical across all four question-type frames; only the center
 * panel swaps). Owns question-nav state (current index, direction for the panel transition,
 * sidebar drawer open state, dismissed-banner, exit/submit modal open state) and the debounced
 * autosave draft for the question currently on screen. Answer persistence, flag persistence, and
 * submission are all delegated to the caller via props — this component never calls an API
 * directly.
 */
export function MockExamShell({
  status,
  error,
  onRetry,
  meta,
  questions,
  subjects,
  answers,
  flaggedQuestionIds,
  remainingSeconds,
  onAnswerChange,
  answerSaveState,
  onToggleFlag,
  onExitConfirmed,
  onSubmitExam,
  submitting,
  runCode,
  submitCode,
}: MockExamShellProps): React.JSX.Element {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [programmingByQuestion, setProgrammingByQuestion] = useState<
    Record<string, ProgrammingUiState>
  >({});

  const debounceHandle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runQueuedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIndex] as MockExamQuestionData | undefined;

  // Only actually saves if there's a pending debounced edit — navigating away from a question
  // nobody touched must not re-save its unchanged value (that would needlessly flip the save
  // indicator to "Saved" for a question the student never answered).
  const flushPendingSave = (questionId: string, value: string): void => {
    if (!debounceHandle.current) return;
    clearTimeout(debounceHandle.current);
    debounceHandle.current = null;
    onAnswerChange(questionId, value);
  };

  // Re-sync the draft whenever the visible question changes, and flush any not-yet-fired
  // autosave for the question being left so a fast Next/Previous never drops an edit. Also resets
  // the displayed save indicator to idle, since `answerSaveState` reflects the parent's mutation
  // status globally — without this, a previous question's "Saved" would flash on a fresh,
  // untouched question until this one triggers its own save.
  const [displaySaveState, setDisplaySaveState] = useState<AnswerSaveState>('idle');
  useEffect(() => {
    if (!currentQuestion) return;
    setDraft(answers[currentQuestion.id]?.value ?? '');
    setDisplaySaveState('idle');
    return () => {
      if (debounceHandle.current) clearTimeout(debounceHandle.current);
      if (runQueuedTimer.current) clearTimeout(runQueuedTimer.current);
    };
  }, [currentQuestion?.id]);

  useEffect(() => {
    setDisplaySaveState(answerSaveState);
  }, [answerSaveState]);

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
  const questionTypeLabels = questions.map((question) => QUESTION_TYPE_LABEL[question.type]);

  // Module boundaries, derived from `subjects`' contiguous item counts — the same assumption
  // `MockExamSidebar`'s grouping uses.
  let activeSubjectCode: string | undefined;
  const subjectStartIndex = new Map<string, number>();
  if (subjects) {
    let cursor = 0;
    for (const subject of subjects) {
      subjectStartIndex.set(subject.code, cursor);
      if (currentIndex >= cursor && currentIndex < cursor + subject.itemCount) {
        activeSubjectCode = subject.code;
      }
      cursor += subject.itemCount;
    }
  }

  function jumpTo(index: number): void {
    const clamped = Math.max(0, Math.min(totalQuestions - 1, index));
    if (clamped === currentIndex || !currentQuestion) return;
    flushPendingSave(currentQuestion.id, draft);
    setDirection(clamped > currentIndex ? 'forward' : 'backward');
    setCurrentIndex(clamped);
    setDrawerOpen(false);
  }

  function handleDraftChange(value: string): void {
    setDraft(value);
    if (!currentQuestion) return;
    // A code edit invalidates the last run's output — clear it so a stale stdout can't be read
    // as if it reflected the current code.
    if (currentQuestion.type === 'programming' && programmingState.output) {
      patchProgrammingState({ output: null, runStatus: 'idle' });
    }
    if (debounceHandle.current) clearTimeout(debounceHandle.current);
    debounceHandle.current = setTimeout(() => {
      debounceHandle.current = null;
      onAnswerChange(currentQuestion.id, value);
    }, AUTOSAVE_DEBOUNCE_MS);
  }

  function handleSubmitConfirmed(): void {
    if (currentQuestion) flushPendingSave(currentQuestion.id, draft);
    onSubmitExam();
  }

  const programmingState: ProgrammingUiState =
    currentQuestion.type === 'programming'
      ? (programmingByQuestion[currentQuestion.id] ?? {
          language: currentQuestion.languages[0] ?? 'python',
          theme: 'dark',
          activeTab: 'test-cases',
          runStatus: 'idle',
          output: null,
        })
      : { language: '', theme: 'dark', activeTab: 'test-cases', runStatus: 'idle', output: null };

  function patchProgrammingState(patch: Partial<ProgrammingUiState>): void {
    if (!currentQuestion) return;
    const questionId = currentQuestion.id;
    setProgrammingByQuestion((previous) => ({
      ...previous,
      [questionId]: { ...programmingState, ...previous[questionId], ...patch },
    }));
  }

  async function handleRunCode(): Promise<void> {
    if (!currentQuestion || currentQuestion.type !== 'programming') return;
    const questionId = currentQuestion.id;
    patchProgrammingState({ runStatus: 'running', activeTab: 'output', output: null });
    // Judge0 submissions queue past a ~10s wait rather than reject (SRS non-functional
    // requirement) — surface that instead of leaving the Run button looking hung.
    runQueuedTimer.current = setTimeout(() => {
      patchProgrammingState({ runStatus: 'queued' });
    }, 10_000);
    try {
      const result = await runCode(questionId, programmingState.language, draft);
      // The result is already verdict-free — the backend redacts it for Mock Exam (design
      // rule #5). The shell only ever renders raw stdout/stderr and compile status.
      patchProgrammingState({
        runStatus: result.queued ? 'queued' : 'ran',
        output: toRunOutput(result),
      });
    } catch {
      patchProgrammingState({ runStatus: 'idle' });
    } finally {
      if (runQueuedTimer.current) {
        clearTimeout(runQueuedTimer.current);
        runQueuedTimer.current = null;
      }
    }
  }

  async function handleSubmitCode(): Promise<void> {
    if (!currentQuestion || currentQuestion.type !== 'programming') return;
    flushPendingSave(currentQuestion.id, draft);
    try {
      await submitCode(currentQuestion.id, programmingState.language, draft);
    } catch {
      // Best-effort placeholder — real error surfacing lands with the Execution Service wiring.
    }
  }

  const panelTransitionClass =
    direction === 'forward'
      ? 'motion-safe:animate-[question-panel-in-forward_180ms_ease-out]'
      : 'motion-safe:animate-[question-panel-in-backward_180ms_ease-out]';

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface">
      <MockExamHeader
        currentIndex={currentIndex}
        totalQuestions={totalQuestions}
        remainingSeconds={remainingSeconds}
        flagged={flaggedQuestionIds.includes(currentQuestion.id)}
        onToggleFlag={() => onToggleFlag(currentQuestion.id)}
        onExit={() => setExitModalOpen(true)}
        onOpenQuestionNav={() => setDrawerOpen(true)}
        answeredCount={answeredIndexes.size}
      />

      <MockExamBanner dismissed={bannerDismissed} onDismiss={() => setBannerDismissed(true)} />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="flex flex-1 justify-center px-4 py-6 sm:px-6 sm:py-8">
            <div
              className={`flex w-full flex-col ${
                currentQuestion.type === 'programming' || currentQuestion.type === 'diagramming'
                  ? WIDE_CONTENT_MAX_WIDTH
                  : STANDARD_CONTENT_MAX_WIDTH
              }`}
            >
              <div key={currentQuestion.id} className={panelTransitionClass}>
                <MockExamQuestion
                  question={currentQuestion}
                  value={draft}
                  onChange={handleDraftChange}
                  saveState={displaySaveState}
                  programming={
                    currentQuestion.type === 'programming'
                      ? {
                          language: programmingState.language,
                          onLanguageChange: (language) => patchProgrammingState({ language }),
                          theme: programmingState.theme,
                          onThemeChange: (theme) => patchProgrammingState({ theme }),
                          activeTab: programmingState.activeTab,
                          onTabChange: (activeTab) => patchProgrammingState({ activeTab }),
                          runStatus: programmingState.runStatus,
                          output: programmingState.output,
                          onRun: () => void handleRunCode(),
                          onSubmit: () => void handleSubmitCode(),
                        }
                      : undefined
                  }
                />
              </div>

              <QuestionBottomNav
                currentIndex={currentIndex}
                totalQuestions={totalQuestions}
                onPrevious={() => jumpTo(currentIndex - 1)}
                onNext={() => jumpTo(currentIndex + 1)}
              />
            </div>
          </div>
        </div>

        <MockExamSidebar
          examTitle={meta.title}
          examSubtitle={meta.subtitle}
          totalQuestions={totalQuestions}
          answeredCount={answeredIndexes.size}
          currentIndex={currentIndex}
          answeredIndexes={answeredIndexes}
          flaggedIndexes={flaggedIndexes}
          questionTypeLabels={questionTypeLabels}
          subjects={subjects}
          onJumpTo={jumpTo}
          onSubmit={() => setSubmitModalOpen(true)}
          onExit={() => setExitModalOpen(true)}
          drawerOpen={drawerOpen}
          onDrawerClose={() => setDrawerOpen(false)}
        />

        {subjects && activeSubjectCode ? (
          <MockExamModuleTabs
            subjects={subjects}
            activeCode={activeSubjectCode}
            onSelect={(code) => jumpTo(subjectStartIndex.get(code) ?? 0)}
          />
        ) : null}
      </div>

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
        totalQuestions={totalQuestions}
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
        className="mt-1 rounded-xl bg-pb-green-700 px-5 py-2.5 text-sm font-semibold text-pb-surface transition-colors duration-150 hover:bg-pb-green-800 active:scale-95"
      >
        Retry
      </button>
    </div>
  );
}
