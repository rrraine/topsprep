import { ArrowRightIcon } from '../icons/ArrowRightIcon';
import { ChevronDownIcon } from '../icons/ChevronDownIcon';
import { ChevronLeftIcon } from '../icons/ChevronLeftIcon';
import { FlagIcon } from '../icons/FlagIcon';
import { InfoIcon } from '../icons/InfoIcon';
import { MarkdownText } from '../shared/MarkdownText';

/** One placeholder multiple-choice question for the Study Session screen. No real item bank is
 *  connected yet — see `PLACEHOLDER_STUDY_SESSION_QUESTIONS` in
 *  `apps/student/app/study-plan/session/page.tsx` for the fixed local dataset this renders. */
export interface StudySessionQuestion {
  id: string;
  prompt: string;
  options: { id: 'A' | 'B' | 'C' | 'D'; text: string }[];
}

// ---------------------------------------------------------------------------
// Top bar: topic tag, progress, counter, Flag toggle
// ---------------------------------------------------------------------------

export interface StudySessionTopBarProps {
  readonly topicTag: string;
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly flagged: boolean;
  readonly onToggleFlag: () => void;
}

/**
 * @description Top row of the Study Session main panel: a topic tag pill, a thin session
 * progress bar, the "N / M" question counter, and a Flag/Flagged toggle button.
 * @param props - Topic label, current position, and flag state/handler.
 */
export function StudySessionTopBar({
  topicTag,
  currentIndex,
  totalQuestions,
  flagged,
  onToggleFlag,
}: StudySessionTopBarProps): React.JSX.Element {
  const percent = totalQuestions > 0 ? ((currentIndex + 1) / totalQuestions) * 100 : 0;

  return (
    <div className="flex items-center gap-3">
      <span className="shrink-0 rounded-full bg-gold/20 px-3 py-1 text-xs font-semibold text-[#8a6a1f]">
        {topicTag}
      </span>

      <div className="h-1.5 flex-1 rounded-full bg-[#f3f4f6]">
        <div
          className="h-1.5 rounded-full bg-gold transition-[width] duration-300"
          style={{ width: `${percent}%` }}
        />
      </div>

      <span className="shrink-0 text-xs font-medium text-[#99a1af]">
        {currentIndex + 1} / {totalQuestions}
      </span>

      <button
        type="button"
        onClick={onToggleFlag}
        className={`flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
          flagged ? 'bg-[#fee2e2] text-[#c0392b]' : 'text-[#6a7282] hover:bg-[#f3f4f6]'
        }`}
      >
        <FlagIcon className="size-3.5" />
        {flagged ? 'Flagged' : 'Flag'}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Question card: prompt + A-D options
// ---------------------------------------------------------------------------

export interface StudySessionQuestionCardProps {
  readonly question: StudySessionQuestion;
  readonly selectedOptionId: string | null;
  readonly onSelectOption: (optionId: string) => void;
}

/**
 * @description The question prompt plus four lettered (A–D) full-width option buttons. Selecting
 * an option is local UI state only — no correctness is computed here, since there's no answer
 * key wired up yet.
 * @param props - The question, the currently-selected option (if any), and a select handler.
 */
export function StudySessionQuestionCard({
  question,
  selectedOptionId,
  onSelectOption,
}: StudySessionQuestionCardProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-5 rounded-2xl border border-[#f3f4f6] bg-white p-6">
      <MarkdownText
        questionText
        text={question.prompt}
        className="text-base text-[#101828] [&_p]:whitespace-pre-line"
      />

      <div className="flex flex-col gap-3">
        {question.options.map((option) => {
          const selected = selectedOptionId === option.id;
          return (
            <button
              key={option.id}
              type="button"
              onClick={() => onSelectOption(option.id)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3.5 text-left transition-colors ${
                selected ? 'border-gold bg-gold/10' : 'border-[#f3f4f6] hover:border-[#e5e7eb]'
              }`}
            >
              <span
                className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                  selected ? 'border-gold bg-gold text-white' : 'border-[#d1d5dc] text-[#6a7282]'
                }`}
              >
                {option.id}
              </span>
              <span className="text-sm text-[#101828]">{option.text}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Reveal Answer accordion
// ---------------------------------------------------------------------------

export interface StudySessionRevealPanelProps {
  readonly revealed: boolean;
  readonly onToggle: () => void;
}

/**
 * @description "Reveal Answer" accordion trigger and panel. Deliberately does not assert which
 * option is correct or show a real explanation — grading and AI-generated explanations aren't
 * wired up until Sprint 3 (TOPS-AI-S4, Review-S4). The expanded panel is a placeholder notice
 * rather than a fabricated answer key.
 * @param props - Whether the panel is expanded, and a toggle handler.
 */
export function StudySessionRevealPanel({
  revealed,
  onToggle,
}: StudySessionRevealPanelProps): React.JSX.Element {
  return (
    <div className="rounded-xl bg-gold/10">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-2 px-4 py-3"
      >
        <span className="flex items-center gap-2 text-sm font-medium text-[#8a6a1f]">
          <InfoIcon className="size-4" />
          {revealed ? 'Hide Answer & Explanation' : 'Reveal Answer'}
        </span>
        <ChevronDownIcon
          className={`size-4 text-[#8a6a1f] transition-transform ${revealed ? 'rotate-180' : ''}`}
        />
      </button>

      {revealed ? (
        <div className="border-t border-gold/20 px-4 py-4">
          <p className="text-sm text-[#8a6a1f]">
            Answer explanations aren&apos;t available yet — grading and AI-generated feedback are
            coming in a future update.
          </p>
        </div>
      ) : null}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Previous / Next footer
// ---------------------------------------------------------------------------

export interface StudySessionNavFooterProps {
  readonly currentIndex: number;
  readonly totalQuestions: number;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
}

/**
 * @description Previous/Next navigation between placeholder questions, with a small dot
 * indicator in between. Previous disables on the first question; Next disables on the last, since
 * there's no session-complete flow to advance into yet.
 * @param props - Current position and the two navigation handlers.
 */
export function StudySessionNavFooter({
  currentIndex,
  totalQuestions,
  onPrevious,
  onNext,
}: StudySessionNavFooterProps): React.JSX.Element {
  return (
    <div className="flex items-center justify-between gap-3">
      <button
        type="button"
        onClick={onPrevious}
        disabled={currentIndex === 0}
        className={`flex items-center gap-1 rounded-full border px-4 py-2.5 text-sm font-semibold transition-colors ${
          currentIndex === 0
            ? 'cursor-not-allowed border-[#f3f4f6] text-[#d1d5dc]'
            : 'border-[#e5e7eb] text-[#4a5565] hover:bg-[#f9fafb]'
        }`}
      >
        <ChevronLeftIcon className="size-3.5" />
        Previous
      </button>

      <div className="flex items-center gap-1.5">
        {Array.from({ length: totalQuestions }, (_, index) => (
          <span
            key={index}
            className={`h-1.5 rounded-full transition-all ${
              index === currentIndex ? 'w-5 bg-gold' : 'w-1.5 bg-[#e5e7eb]'
            }`}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={onNext}
        disabled={currentIndex === totalQuestions - 1}
        className={`flex items-center gap-1 rounded-full px-4 py-2.5 text-sm font-semibold transition-colors ${
          currentIndex === totalQuestions - 1
            ? 'cursor-not-allowed bg-gold/40 text-white/70'
            : 'bg-gold text-[#101828] hover:bg-gold/90'
        }`}
      >
        Next
        <ArrowRightIcon className="size-4" />
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Session sidebar: title/meta, question navigator + legend, Exit Session
// ---------------------------------------------------------------------------

export interface StudySessionSidebarPanelProps {
  /** `null` renders "—" — there's no real session/roadmap data to name this session yet. */
  readonly sessionTitle: string | null;
  readonly syllabusTag: string | null;
  readonly sessionNumber: number | null;
  readonly sessionTotal: number | null;
  readonly totalQuestions: number;
  readonly currentIndex: number;
  readonly answeredIndexes: Set<number>;
  readonly flaggedIndexes: Set<number>;
  readonly onJumpTo: (index: number) => void;
  readonly onExit: () => void;
}

/**
 * @description The Study Session's own right-hand panel (distinct from the app's persistent left
 * nav sidebar): session title/syllabus tag/position, a numbered question navigator with a
 * Current/Answered/Flagged legend, and a pinned "Exit Session" button. All session metadata
 * defaults to "—" placeholders — there's no real session/roadmap data to draw from yet.
 * @param props - Session metadata, navigator state, and the jump/exit handlers.
 */
export function StudySessionSidebarPanel({
  sessionTitle,
  syllabusTag,
  sessionNumber,
  sessionTotal,
  totalQuestions,
  currentIndex,
  answeredIndexes,
  flaggedIndexes,
  onJumpTo,
  onExit,
}: StudySessionSidebarPanelProps): React.JSX.Element {
  return (
    <div className="flex h-full w-full max-w-[280px] shrink-0 flex-col gap-6 border-l border-[#f3f4f6] bg-white p-5">
      <div className="flex flex-col gap-1">
        <p className="text-[10px] font-bold tracking-wider text-[#99a1af] uppercase">Session</p>
        <p className="text-sm font-bold text-[#101828]">{sessionTitle ?? '—'}</p>
        <p className="text-xs text-[#99a1af]">
          {syllabusTag ?? '—'} · Session {sessionNumber ?? '—'} of {sessionTotal ?? '—'}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-[10px] font-bold tracking-wider text-[#99a1af] uppercase">Questions</p>

        <div className="flex flex-wrap gap-2">
          {Array.from({ length: totalQuestions }, (_, index) => {
            const isCurrent = index === currentIndex;
            const isFlagged = flaggedIndexes.has(index);
            const isAnswered = answeredIndexes.has(index);

            const stateClass = isCurrent
              ? 'bg-gold text-white'
              : isFlagged
                ? 'bg-[#fca5a5] text-[#7f1d1d]'
                : isAnswered
                  ? 'bg-gold/25 text-[#8a6a1f]'
                  : 'bg-[#f3f4f6] text-[#6a7282]';

            return (
              <button
                key={index}
                type="button"
                onClick={() => onJumpTo(index)}
                className={`flex size-8 items-center justify-center rounded-lg text-sm font-semibold transition-colors ${stateClass}`}
              >
                {index + 1}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-1.5 pt-1">
          <span className="flex items-center gap-2 text-xs text-[#6a7282]">
            <span className="size-2 rounded-full bg-gold" />
            Current
          </span>
          <span className="flex items-center gap-2 text-xs text-[#6a7282]">
            <span className="size-2 rounded-full bg-gold/25" />
            Answered
          </span>
          <span className="flex items-center gap-2 text-xs text-[#6a7282]">
            <span className="size-2 rounded-full bg-[#fca5a5]" />
            Flagged
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={onExit}
        className="mt-auto h-10 rounded-full border border-[#e5e7eb] text-sm font-semibold text-[#4a5565] transition-colors hover:bg-[#f9fafb]"
      >
        Exit Session
      </button>
    </div>
  );
}
