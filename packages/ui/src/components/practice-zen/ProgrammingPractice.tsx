'use client';

import type {
  ExplanationRequest,
  ExplanationResult,
  PracticeProgrammingQuestion,
  PracticeQuestionNavItem,
  PracticeSelfAssessment,
} from '@topsprep/types';
import { useEffect, useRef, useState } from 'react';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ExternalLinkIcon } from '../icons/ExternalLinkIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { AiExplanationPanel, type AiExplanationStatus } from '../shared/AiExplanationPanel';
import {
  CodeExecutionPanelSlot,
  type CodeEditorTheme,
  type CodeExecutionTab,
  type CodeRunStatus,
} from '../shared/CodeExecutionPanelSlot';
import { QuestionBottomNav } from '../shared/QuestionBottomNav';
import { SaveIndicator, type AnswerSaveState } from '../shared/SaveIndicator';
import { ExampleCodeBlock } from './ExampleCodeBlock';
import { PracticeZenExitModal } from './PracticeZenExitModal';
import { PracticeZenHeader, type QuestionDotStatus } from './PracticeZenHeader';
import { PracticeZenSessionSidebar } from './PracticeZenSessionSidebar';
import { QuestionHeaderCard } from './QuestionHeaderCard';

const CODE_DEBOUNCE_MS = 600;
const NOTES_DEBOUNCE_MS = 600;
/** Judge0 submissions queue past this wait rather than reject (SRS non-functional requirement) —
 *  if the stubbed `runCode` hasn't settled by then, the UI must show "queued", not sit looking
 *  hung. Once real Judge0 wiring lands, the queued verdict should come from the service itself
 *  instead of this client-side timeout, but the visible behavior stays the same either way. */
const RUN_QUEUED_AFTER_MS = 10_000;
/** Wider than the other Practice/Zen templates (700px) — Programming's own Figma frames use an
 *  almost-full-width column (~1173px) for the code editor, and the user asked for both
 *  Programming and Diagramming to get that extra room to work in. */
const WIDE_CONTENT_MAX_WIDTH = 'max-w-[1160px]';

const SELF_ASSESSMENT_OPTIONS: { value: PracticeSelfAssessment; label: string }[] = [
  { value: 'learning', label: 'Learning' },
  { value: 'reviewing', label: 'Reviewing' },
  { value: 'mastered', label: 'Mastered' },
];

type FeedbackTab = 'rationale' | 'notes';

interface ProgrammingUiState {
  language: string;
  theme: CodeEditorTheme;
  activeTab: CodeExecutionTab;
  runStatus: CodeRunStatus;
}

export interface ProgrammingPracticeProps {
  /** Mirrors TanStack Query's `status` for the question fetch. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  readonly sessionTitle: string;
  /** e.g. "Zen Mode" or "Study Area". */
  readonly modeLabel: string;
  readonly sessionNumber: number;
  readonly questions: readonly PracticeQuestionNavItem[];
  /** One entry per question, in `questions` order — the top bar's dot strip. */
  readonly questionStatuses: readonly QuestionDotStatus[];
  /** The current question's point value, for the header card's chip. `0` renders just the type. */
  readonly currentMaxPoints: number;
  readonly currentIndex: number;
  readonly answeredQuestionIds: readonly string[];
  readonly flaggedQuestionIds: readonly string[];

  readonly question: PracticeProgrammingQuestion;
  /** Current source draft — callers should seed this from the saved answer, falling back to
   *  `question.starterCodeByLanguage` for the default language if nothing's saved yet. */
  readonly code: string;
  readonly onCodeChange: (value: string) => void;
  readonly codeSaveState: AnswerSaveState;

  readonly notesValue: string;
  readonly onNotesChange: (value: string) => void;
  readonly notesSaveState: AnswerSaveState;

  readonly flagged: boolean;
  readonly onToggleFlag: () => void;

  readonly selfAssessment: PracticeSelfAssessment | null;
  readonly onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;

  /** Fetches a short, personalized AI explanation of the item's rationale (SP1-86, AI Gateway).
   *  Called once per question, the first time its answer is revealed. */
  readonly onExplainAnswer: (request: ExplanationRequest) => Promise<ExplanationResult>;

  readonly onJumpTo: (index: number) => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  readonly onExitConfirmed: () => void;

  /** Stub — TODO wire to the Execution Service. Resolves/rejects a mocked promise for now. */
  readonly runCode: (questionId: string, language: string, source: string) => Promise<void>;
  /** Stub — TODO wire to the real coding-item submit flow. */
  readonly submitCode: (questionId: string, language: string, source: string) => Promise<void>;

  /** A TARGETED session's "Check answers: At the end" setting (Standards §6.17) — when `false`,
   *  the Reveal Answer accordion stays hidden for the whole attempt; Run/Submit keep working
   *  (the student's own test-run output isn't "the answer"), and feedback first appears on the
   *  Results page. Defaults to `true` (today's behavior). */
  readonly revealFeedback?: boolean;
  /** Forwarded to `<PracticeZenHeader>` — see its own prop doc. */
  readonly remainingSeconds?: number | null;

  /** The Results page's read-only question view (Standards §6.18) — Run/Submit are inert, the
   *  session-nav sidebar is hidden, and the rationale panel is always open with no toggle.
   *  `<CodeExecutionPanelSlot />`'s editor has no read-only mode of its own; the caller is
   *  expected to pass no-op `onCodeChange`/`runCode`/`submitCode` here so nothing persists.
   *  Defaults to `false` (today's live-session behavior). */
  readonly readOnly?: boolean;
  /** Read-only only: renders a floating "Back to results" button (Standards §6.18). */
  readonly onBackToResults?: () => void;
}

/**
 * @description Study Area/Zen Mode's Programming template (Figma 520:2492 attempt state, 520:2802
 * feedback/Rationale state, 520:3161 feedback/Notes state — one screen, not three routes; the
 * same attempt→Rationale→Notes pattern as the other three Practice/Zen templates). None of the
 * three frames mock up a per-test-case pass/fail results list, so `<CodeExecutionPanelSlot />`'s
 * Output tab stays the same documented stub used by Mock Exam — not an invented results UI.
 *
 * Reuses `<CodeExecutionPanelSlot />` wholesale rather than duplicating the editor chrome, and
 * adds the SRS's "queued past 10s" requirement on top of it via `RUN_QUEUED_AFTER_MS`, since the
 * shared slot only exposes the `runStatus` states — deciding *when* to flip to `queued` is the
 * caller's job.
 *
 * Only the surrounding chrome (prompt, constraints, Reveal Answer accordion) participates in the
 * direction-aware question-switch transition — `<CodeExecutionPanelSlot />` itself lives inside
 * that same per-question block (so it correctly resets to a new question's code) but is never
 * keyed by `activeFeedbackTab`/`revealed`/flag state, so toggling those never remounts the editor.
 */
export function ProgrammingPractice({
  status,
  error,
  onRetry,
  sessionTitle,
  modeLabel,
  sessionNumber,
  questions,
  questionStatuses,
  currentMaxPoints,
  currentIndex,
  answeredQuestionIds,
  flaggedQuestionIds,
  question,
  code,
  onCodeChange,
  codeSaveState,
  notesValue,
  onNotesChange,
  notesSaveState,
  flagged,
  onToggleFlag,
  selfAssessment,
  onSelfAssessmentChange,
  onExplainAnswer,
  onJumpTo,
  onPrevious,
  onNext,
  onExitConfirmed,
  runCode,
  submitCode,
  revealFeedback = true,
  remainingSeconds = null,
  readOnly = false,
  onBackToResults,
}: ProgrammingPracticeProps): React.JSX.Element {
  const [direction, setDirection] = useState<'forward' | 'backward'>('forward');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [revealed, setRevealed] = useState(() => readOnly);
  const [activeFeedbackTab, setActiveFeedbackTab] = useState<FeedbackTab>('rationale');
  const [explainStatus, setExplainStatus] = useState<AiExplanationStatus>('idle');
  const [explanation, setExplanation] = useState<string | null>(null);

  const [codeDraft, setCodeDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');
  const [displayCodeSaveState, setDisplayCodeSaveState] = useState<AnswerSaveState>('idle');
  const [displayNotesSaveState, setDisplayNotesSaveState] = useState<AnswerSaveState>('idle');
  const [programmingState, setProgrammingState] = useState<ProgrammingUiState>({
    language: question.languages[0] ?? 'python',
    theme: 'dark',
    activeTab: 'test-cases',
    runStatus: 'idle',
  });

  const codeDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notesDebounce = useRef<ReturnType<typeof setTimeout> | null>(null);
  const queuedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const previousIndex = useRef(currentIndex);
  /** Question id already explained (or currently being explained) — a ref so re-opening the
   *  reveal panel doesn't refetch for the same question. */
  const explainedQuestionId = useRef<string | null>(null);

  const totalQuestions = questions.length;
  const answeredSet = new Set(answeredQuestionIds);
  const flaggedSet = new Set(flaggedQuestionIds);

  // Re-sync drafts and reset per-question UI state (reveal/tab/editor runtime) whenever the
  // question changes, flushing any not-yet-fired autosave for the question being left — only if
  // there's actually a pending debounce, so navigating away from an untouched field never
  // needlessly re-saves it and flashes a stale "Saved" indicator on the next question (the same
  // bug class fixed on the other three templates).
  useEffect(() => {
    if (codeDebounce.current) {
      clearTimeout(codeDebounce.current);
      codeDebounce.current = null;
      onCodeChange(codeDraft);
    }
    if (notesDebounce.current) {
      clearTimeout(notesDebounce.current);
      notesDebounce.current = null;
      onNotesChange(notesDraft);
    }
    if (queuedTimer.current) clearTimeout(queuedTimer.current);
    setCodeDraft(code);
    setNotesDraft(notesValue);
    setDisplayCodeSaveState('idle');
    setDisplayNotesSaveState('idle');
    setRevealed(readOnly);
    setActiveFeedbackTab('rationale');
    setExplainStatus('idle');
    setExplanation(null);
    setProgrammingState({
      language: question.languages[0] ?? 'python',
      theme: 'dark',
      activeTab: 'test-cases',
      runStatus: 'idle',
    });
    if (previousIndex.current !== currentIndex) {
      setDirection(currentIndex > previousIndex.current ? 'forward' : 'backward');
      previousIndex.current = currentIndex;
    }
    return () => {
      if (codeDebounce.current) clearTimeout(codeDebounce.current);
      if (notesDebounce.current) clearTimeout(notesDebounce.current);
      if (queuedTimer.current) clearTimeout(queuedTimer.current);
    };
  }, [question.id]);

  useEffect(() => {
    setDisplayCodeSaveState(codeSaveState);
  }, [codeSaveState]);

  useEffect(() => {
    setDisplayNotesSaveState(notesSaveState);
  }, [notesSaveState]);

  if (status === 'pending') return <ProgrammingPracticeSkeleton />;
  if (status === 'error') {
    return <ProgrammingPracticeError error={error ?? null} onRetry={onRetry} />;
  }

  function handleCodeDraftChange(value: string): void {
    setCodeDraft(value);
    if (codeDebounce.current) clearTimeout(codeDebounce.current);
    codeDebounce.current = setTimeout(() => {
      codeDebounce.current = null;
      onCodeChange(value);
    }, CODE_DEBOUNCE_MS);
  }

  function handleNotesDraftChange(value: string): void {
    setNotesDraft(value);
    if (notesDebounce.current) clearTimeout(notesDebounce.current);
    notesDebounce.current = setTimeout(() => {
      notesDebounce.current = null;
      onNotesChange(value);
    }, NOTES_DEBOUNCE_MS);
  }

  function patchProgrammingState(patch: Partial<ProgrammingUiState>): void {
    setProgrammingState((previous) => ({ ...previous, ...patch }));
  }

  async function handleRunCode(): Promise<void> {
    patchProgrammingState({ runStatus: 'running' });
    queuedTimer.current = setTimeout(() => {
      patchProgrammingState({ runStatus: 'queued' });
    }, RUN_QUEUED_AFTER_MS);
    try {
      await runCode(question.id, programmingState.language, codeDraft);
      patchProgrammingState({ runStatus: 'ran' });
    } catch {
      patchProgrammingState({ runStatus: 'idle' });
    } finally {
      if (queuedTimer.current) {
        clearTimeout(queuedTimer.current);
        queuedTimer.current = null;
      }
    }
  }

  /** Fetches the AI Gateway explanation once per question (ref-guarded, not state-guarded, so a
   *  close/reopen of the reveal panel never double-fetches). No single "correct" source exists
   *  for a coding item (unlike MCQ), so `correctAnswer` is omitted — the prompt leans on the
   *  item's own rationale/constraints plus the student's code instead. */
  function requestExplanation(): void {
    if (explainedQuestionId.current === question.id) return;
    explainedQuestionId.current = question.id;

    setExplainStatus('loading');
    onExplainAnswer({
      itemId: question.id,
      // `performance` was dropped from `ContentBankItemType` — this template (and Diagramming's)
      // has no reachable question type anymore, kept only until a decision is made to remove it.
      itemType: 'description',
      question: question.prompt,
      studentAnswer: codeDraft,
    })
      .then((result) => {
        setExplanation(result.explanation);
        setExplainStatus('loaded');
      })
      .catch(() => {
        setExplanation("We couldn't load an explanation right now. Please try again in a moment.");
        setExplainStatus('loaded');
      });
  }

  async function handleSubmitCode(): Promise<void> {
    if (codeDebounce.current) {
      clearTimeout(codeDebounce.current);
      codeDebounce.current = null;
      onCodeChange(codeDraft);
    }
    try {
      await submitCode(question.id, programmingState.language, codeDraft);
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
      <PracticeZenHeader
        modeLabel={modeLabel}
        currentIndex={currentIndex}
        questionStatuses={questionStatuses}
        onExit={() => setExitModalOpen(true)}
        onOpenSessionNav={readOnly ? undefined : () => setDrawerOpen(true)}
        answeredCount={answeredSet.size}
        remainingSeconds={remainingSeconds}
        readOnlyLabel={
          readOnly ? `Read-only · Q${currentIndex + 1} of ${totalQuestions}` : undefined
        }
      />

      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 flex-col overflow-y-auto">
          <div className="flex flex-1 justify-center px-4 py-6 sm:px-6 sm:py-8">
            <div className={`flex w-full ${WIDE_CONTENT_MAX_WIDTH} flex-col`}>
              <div key={question.id} className={panelTransitionClass}>
                <QuestionHeaderCard
                  categoryLabel={question.topic}
                  questionNumber={currentIndex + 1}
                  typeAndPointsLabel={`Performance${currentMaxPoints > 0 ? ` · ${currentMaxPoints} pts` : ''}`}
                  flagged={flagged}
                  onToggleFlag={onToggleFlag}
                  readOnly={readOnly}
                />

                {question.isTeacherReviewed ? (
                  <div className="mt-2 flex items-center gap-2">
                    <span className="flex shrink-0 items-center gap-1 text-[10px] font-semibold text-pb-green-700">
                      <CircleCheckIcon className="size-2.5" />
                      Teacher-Reviewed
                    </span>
                  </div>
                ) : null}

                <p className="mt-4 text-base font-semibold whitespace-pre-line text-pb-ink sm:text-[17px]">
                  {question.prompt}
                </p>

                {question.context?.type === 'text' ? (
                  <ExampleCodeBlock code={question.context.markdown} className="mt-5" />
                ) : null}

                <div className="mt-6 flex flex-col gap-6 rounded-2xl border border-pb-border bg-pb-surface p-6 sm:p-7">
                  {question.constraints.length > 0 ? (
                    <div className="rounded-xl border border-pb-border bg-pb-surface-2 p-3">
                      <p className="text-[10px] font-bold tracking-wider text-pb-faint uppercase">
                        Constraints
                      </p>
                      <ul className="mt-1.5 flex flex-col gap-1">
                        {question.constraints.map((constraint, index) => (
                          <li key={index} className="flex gap-2 text-xs text-pb-muted">
                            <span className="text-pb-faint">—</span>
                            {constraint}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  <div className="flex items-center justify-end">
                    <SaveIndicator state={displayCodeSaveState} />
                  </div>

                  <CodeExecutionPanelSlot
                    language={programmingState.language}
                    languages={question.languages}
                    onLanguageChange={(language) => patchProgrammingState({ language })}
                    theme={programmingState.theme}
                    onThemeChange={(theme) => patchProgrammingState({ theme })}
                    value={codeDraft}
                    onChange={handleCodeDraftChange}
                    testCases={question.testCases}
                    activeTab={programmingState.activeTab}
                    onTabChange={(activeTab) => patchProgrammingState({ activeTab })}
                    runStatus={programmingState.runStatus}
                    onRun={() => void handleRunCode()}
                    onSubmit={() => void handleSubmitCode()}
                  />
                </div>

                {readOnly ? (
                  <div className="mt-4 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface">
                    <div className="p-5">
                      <RationaleTab
                        question={question}
                        selfAssessment={null}
                        onSelfAssessmentChange={() => undefined}
                        explainStatus="idle"
                        explanation={null}
                      />
                    </div>
                  </div>
                ) : revealFeedback ? (
                  <div className="mt-4 flex flex-col">
                    <button
                      type="button"
                      onClick={() => {
                        const next = !revealed;
                        setRevealed(next);
                        if (next) requestExplanation();
                      }}
                      className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-left transition-colors duration-150 active:scale-[0.99] ${
                        revealed
                          ? 'border-pb-green-300 bg-pb-green-50'
                          : 'border-dashed border-pb-border hover:border-pb-border-strong'
                      }`}
                    >
                      <span className="flex items-center gap-2">
                        <InfoIcon
                          className={`size-3.5 ${revealed ? 'text-pb-green-700' : 'text-pb-faint'}`}
                        />
                        <span
                          className={`text-sm font-medium ${revealed ? 'text-pb-green-700' : 'text-pb-faint'}`}
                        >
                          {revealed ? 'Hide Answer & Explanation' : 'Reveal Answer'}
                        </span>
                      </span>
                      <ChevronDownIcon
                        className={`size-3.5 shrink-0 text-pb-faint transition-transform duration-150 ${revealed ? '-rotate-180 text-pb-green-700' : ''}`}
                      />
                    </button>

                    {revealed ? (
                      <div className="mt-2 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface">
                        <div className="relative flex border-b border-pb-border">
                          <button
                            type="button"
                            onClick={() => setActiveFeedbackTab('rationale')}
                            className={`flex-1 py-2.5 text-xs font-semibold capitalize transition-colors duration-150 ${
                              activeFeedbackTab === 'rationale'
                                ? 'text-pb-green-700'
                                : 'text-pb-faint hover:text-pb-ink'
                            }`}
                          >
                            Rationale
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveFeedbackTab('notes')}
                            className={`flex-1 py-2.5 text-xs font-semibold capitalize transition-colors duration-150 ${
                              activeFeedbackTab === 'notes'
                                ? 'text-pb-green-700'
                                : 'text-pb-faint hover:text-pb-ink'
                            }`}
                          >
                            Notes
                          </button>
                          <div
                            className="absolute bottom-0 left-0 h-[1.75px] w-1/2 bg-pb-green-700 transition-transform duration-150 ease-out motion-reduce:transition-none"
                            style={{
                              transform:
                                activeFeedbackTab === 'notes'
                                  ? 'translateX(100%)'
                                  : 'translateX(0)',
                            }}
                          />
                        </div>

                        <div
                          key={activeFeedbackTab}
                          className="p-5 motion-safe:animate-[fade-in_150ms_ease-out]"
                        >
                          {activeFeedbackTab === 'rationale' ? (
                            <RationaleTab
                              question={question}
                              selfAssessment={selfAssessment}
                              onSelfAssessmentChange={onSelfAssessmentChange}
                              explainStatus={explainStatus}
                              explanation={explanation}
                            />
                          ) : (
                            <NotesTab
                              questionId={question.id}
                              value={notesDraft}
                              onChange={handleNotesDraftChange}
                              saveState={displayNotesSaveState}
                            />
                          )}
                        </div>
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>

              <QuestionBottomNav
                currentIndex={currentIndex}
                totalQuestions={totalQuestions}
                onPrevious={onPrevious}
                onNext={onNext}
              />
            </div>
          </div>
        </div>

        {readOnly ? null : (
          <PracticeZenSessionSidebar
            sessionTitle={sessionTitle}
            modeLabel={modeLabel}
            sessionNumber={sessionNumber}
            questions={questions}
            currentQuestionId={question.id}
            answeredQuestionIds={answeredSet}
            flaggedQuestionIds={flaggedSet}
            onJumpTo={(questionId) => {
              const index = questions.findIndex((item) => item.id === questionId);
              if (index !== -1) onJumpTo(index);
            }}
            onExit={() => setExitModalOpen(true)}
            drawerOpen={drawerOpen}
            onDrawerClose={() => setDrawerOpen(false)}
          />
        )}
      </div>

      {readOnly && onBackToResults ? (
        <button
          type="button"
          onClick={onBackToResults}
          className="fixed bottom-6 right-6 z-20 rounded-full bg-pb-green-700 px-5 py-3 text-sm font-semibold text-pb-surface shadow-[var(--pb-shadow-pop)] transition-colors duration-150 hover:bg-pb-green-800 active:scale-95"
        >
          Back to results
        </button>
      ) : null}

      <PracticeZenExitModal
        open={exitModalOpen}
        unansweredCount={totalQuestions - answeredSet.size}
        onClose={() => setExitModalOpen(false)}
        onConfirm={() => {
          setExitModalOpen(false);
          onExitConfirmed();
        }}
      />
    </div>
  );
}

function RationaleTab({
  question,
  selfAssessment,
  onSelfAssessmentChange,
  explainStatus,
  explanation,
}: {
  question: PracticeProgrammingQuestion;
  selfAssessment: PracticeSelfAssessment | null;
  onSelfAssessmentChange: (value: PracticeSelfAssessment) => void;
  explainStatus: AiExplanationStatus;
  explanation: string | null;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm leading-relaxed text-pb-muted">{question.rationale}</p>

      <AiExplanationPanel status={explainStatus} explanation={explanation} />

      {question.referenceLessonUrl ? (
        <a
          href={question.referenceLessonUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-fit items-center gap-1.5 text-xs font-semibold text-pb-green-700 transition-opacity duration-150 hover:opacity-75"
        >
          <ExternalLinkIcon className="size-3" />
          View reference lesson
        </a>
      ) : null}

      {question.isTeacherReviewed && question.reviewer ? (
        <div className="flex items-center gap-3 rounded-xl border border-pb-green-200 bg-pb-green-50 p-3">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-full bg-pb-green-100">
            <p className="text-xs font-bold text-pb-green-700">{question.reviewer.initials}</p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-pb-ink">{question.reviewer.name}</p>
            <p className="text-[10px] text-pb-faint">{question.reviewer.subtitle}</p>
          </div>
          <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-pb-green-700">
            <CircleCheckIcon className="size-3" />
            Teacher-Reviewed
          </span>
        </div>
      ) : null}

      <div>
        <p className="text-[10px] font-semibold tracking-wider text-pb-faint uppercase">
          Self-assessment
        </p>
        <div className="mt-2 flex gap-1.5">
          {SELF_ASSESSMENT_OPTIONS.map((option) => {
            const selected = selfAssessment === option.value;
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => onSelfAssessmentChange(option.value)}
                aria-pressed={selected}
                className={`flex-1 rounded-lg py-1.5 text-xs font-semibold transition-colors duration-150 active:scale-95 ${
                  selected
                    ? 'bg-pb-green-700 text-pb-surface'
                    : 'bg-pb-surface-3 text-pb-faint hover:bg-pb-border'
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function NotesTab({
  questionId,
  value,
  onChange,
  saveState,
}: {
  questionId: string;
  value: string;
  onChange: (value: string) => void;
  saveState: AnswerSaveState;
}): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <label htmlFor={`notes-${questionId}`} className="text-xs text-pb-faint">
          Your private notes for this question:
        </label>
        <SaveIndicator state={saveState} />
      </div>
      <textarea
        id={`notes-${questionId}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Add a personal note..."
        rows={4}
        className="w-full resize-none rounded-xl border border-pb-border px-4 py-3 text-sm text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
      />
    </div>
  );
}

function ProgrammingPracticeSkeleton(): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface" aria-busy="true">
      <div className="flex w-full shrink-0 items-center gap-3 border-b border-pb-border bg-pb-surface/95 px-4 py-2.5 sm:px-6">
        <div className="h-6 w-32 shrink-0 animate-pulse rounded bg-pb-surface-3" />
        <div className="h-1.5 flex-1 animate-pulse rounded-full bg-pb-surface-3" />
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex min-w-0 flex-1 justify-center px-4 py-8 sm:px-6">
          <div className={`flex w-full ${WIDE_CONTENT_MAX_WIDTH} flex-col gap-5`}>
            <div className="flex flex-col gap-5 rounded-2xl border border-pb-border bg-pb-surface p-7">
              <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
              <div className="h-96 animate-pulse rounded-xl bg-pb-surface-2" />
            </div>
          </div>
        </div>
        <div className="hidden w-[200px] shrink-0 border-l border-pb-border bg-pb-surface p-4 lg:block">
          <div className="h-4 w-20 animate-pulse rounded bg-pb-surface-3" />
          <div className="mt-6 grid grid-cols-5 gap-1.5">
            {Array.from({ length: 5 }, (_, index) => (
              <div key={index} className="aspect-square animate-pulse rounded-md bg-pb-surface-3" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProgrammingPracticeError({
  error,
  onRetry,
}: {
  error: Error | null;
  onRetry: () => void;
}): React.JSX.Element {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-3 bg-pb-surface px-6 text-center">
      <p className="text-sm font-semibold text-pb-ink">Couldn&apos;t load this question</p>
      <p className="max-w-[360px] text-xs text-pb-muted">
        {error?.message ?? 'Something went wrong while reaching the practice service.'}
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
