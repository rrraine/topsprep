'use client';

import type {
  MockExamAnswer,
  MockExamMeta,
  MockExamQuestion as MockExamQuestionData,
  MockExamRunResult,
} from '@topsprep/types';
import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  CodeEditorTheme,
  CodeExecutionTab,
  CodeRunOutput,
  CodeRunStatus,
} from '../shared/CodeExecutionPanelSlot';
import type { QuestionReport } from '../shared/ReportQuestionLink';
import { ExamCalculatorPopover } from '../exam/ExamToolsMenu';
import { EXAM_DEFAULT_ZOOM } from '../exam/ExamZoomControl';
import { MockExamCompilerTool } from './MockExamCompilerTool';
import { MockExamDiagramTool } from './MockExamDiagramTool';
import {
  MockExamToolButtons,
  ToolDock,
  rememberDockHeight,
  rememberedDockHeight,
  type DockedTool,
  type MockExamTool,
} from './MockExamToolDock';
import { MockExamHeader } from './MockExamHeader';
import { MockExamExitModal, MockExamSubmitModal } from './MockExamModals';
import { MockExamModuleTabs } from './MockExamModuleTabs';
import type { AnswerSaveState } from './MockExamQuestionPanels';
import { MockExamQuestion } from './MockExamQuestionPanels';
import { groupQuestionsBySubject, MockExamSidebar } from './MockExamSidebar';

const AUTOSAVE_DEBOUNCE_MS = 600;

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
 * @description The Mock Exam test interface (prototype `isExam`, mock mode; SCREEN_SPECS.md §S8):
 * header (timer, zoom, test date, session no.), the left question list + tracking table, the
 * dotted problem-solving area, the right-edge M1–M4 tabs, and a footer with the Calculator/
 * Compiler/Diagram tools (the latter two docked under the question area), Previous/Next and
 * Finish session. Owns the current index, text size, the
 * exit/submit dialogs and the debounced autosave draft for the question on screen. Finish submits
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
  runCode,
  submitCode,
  runScratchCode,
  onReportQuestion,
}: MockExamShellProps): React.JSX.Element {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(EXAM_DEFAULT_ZOOM);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [programmingByQuestion, setProgrammingByQuestion] = useState<
    Record<string, ProgrammingUiState>
  >({});
  // One tool open at a time; opening one closes the other, and the same button closes it.
  const [tool, setTool] = useState<MockExamTool | null>(null);
  // Docked tools stay mounted (hidden) once opened, so closing the panel never throws away the
  // student's code or drawing.
  const [openedDocks, setOpenedDocks] = useState<ReadonlySet<DockedTool>>(new Set());
  const [dockHeights, setDockHeights] = useState<Record<DockedTool, number>>(() => ({
    compiler: rememberedDockHeight('compiler'),
    diagram: rememberedDockHeight('diagram'),
  }));

  function toggleTool(next: MockExamTool): void {
    setTool((current) => (current === next ? null : next));
    if (next !== 'calculator') setOpenedDocks((current) => new Set(current).add(next));
  }

  function changeDockHeight(dock: DockedTool, height: number): void {
    rememberDockHeight(dock, height);
    setDockHeights((current) => ({ ...current, [dock]: height }));
  }

  const debounceHandle = useRef<ReturnType<typeof setTimeout> | null>(null);
  const runQueuedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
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

  function jumpTo(index: number): void {
    const clamped = Math.max(0, Math.min(totalQuestions - 1, index));
    if (clamped === currentIndex || !currentQuestion) return;
    flushPendingSave(currentQuestion.id, draft);
    setCurrentIndex(clamped);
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

        {/* Main column: the question area, with the docked Compiler/Diagram panel (if open) under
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
              flagged={flaggedQuestionIds.includes(currentQuestion.id)}
              onToggleFlag={() => onToggleFlag(currentQuestion.id)}
              zoomLevel={zoomLevel}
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
          </main>

          {openedDocks.has('compiler') ? (
            <div className={tool === 'compiler' ? 'flex shrink-0 flex-col' : 'hidden'}>
              <ToolDock
                label="Compiler"
                height={dockHeights.compiler}
                onHeightChange={(height) => changeDockHeight('compiler', height)}
              >
                <MockExamCompilerTool onRunCode={runScratchCode} onClose={() => setTool(null)} />
              </ToolDock>
            </div>
          ) : null}
          {openedDocks.has('diagram') ? (
            <div className={tool === 'diagram' ? 'flex shrink-0 flex-col' : 'hidden'}>
              <ToolDock
                label="Diagram"
                height={dockHeights.diagram}
                onHeightChange={(height) => changeDockHeight('diagram', height)}
              >
                <MockExamDiagramTool onClose={() => setTool(null)} />
              </ToolDock>
            </div>
          ) : null}
        </div>

        <MockExamModuleTabs
          groups={groups}
          activeCode={currentQuestion.subjectCode}
          onSelect={(group) => jumpTo(group.indexes[0] ?? 0)}
        />

        {/* 16px padding, 8px gap, nowrap buttons — "Finish session" never clips. Phones: compact
         * "‹" / "›" / "Finish" labels and no divider, so the row fits a 375px screen. */}
        <footer className="relative col-span-full flex items-center gap-2 border-t border-pb-border bg-pb-surface p-4 lg:col-span-1 lg:col-start-2 lg:col-end-[-1] lg:row-start-2">
          <div className="hidden md:block">
            <MockExamToolButtons tool={tool} onToggle={toggleTool} />
          </div>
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
            className="h-9 shrink-0 rounded-full border-[1.5px] border-pb-action bg-pb-action px-5 text-[12px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:border-pb-action-hover hover:bg-pb-action-hover disabled:cursor-not-allowed disabled:opacity-60 max-sm:px-4"
          >
            {submitting ? (
              'Submitting…'
            ) : (
              <>
                <span className="sm:hidden">Finish</span>
                <span className="hidden sm:inline">Finish session</span>
              </>
            )}
          </button>
        </footer>
      </div>

      {tool === 'calculator' ? <ExamCalculatorPopover onClose={() => setTool(null)} /> : null}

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
