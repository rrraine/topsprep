'use client';

import { useEffect, useState } from 'react';
import { MOCK_EXAM_SUBJECT_SHORT_NAME } from '../../constants/mock-exam.constant';
import { EXAM_DEFAULT_ZOOM, ExamZoomControl } from '../exam/ExamZoomControl';
import { useExamTools } from '../exam/useExamTools';
import { formatCountdown } from '../mock-exam/MockExamHeader';
import { PbBrandMark } from '../pebble/PbBrand';
import { PracticeZenExitModal } from './PracticeZenExitModal';
import type { QuestionDotStatus } from './PracticeZenHeader';

/** Text scale per zoom step — the exam question sizes (14–22px) relative to the 16px default. */
const ZOOM_SCALE = [0.875, 1, 1.125, 1.25, 1.375] as const;

/** One loaded question, as the question boxes and tracking table need it. */
export interface PracticeSessionFrameQuestion {
  id: string;
  /** The syllabus area code, e.g. `M2` — `null` if the item isn't mapped to one. */
  areaCode: string | null;
  areaName: string | null;
}

export interface PracticeSessionFrameProps {
  /** Mirrors the session fetch — the frame shows a skeleton or an error-plus-retry instead of
   *  `children` until it's `'success'`. */
  readonly status: 'pending' | 'error' | 'success';
  readonly error?: Error | null;
  readonly onRetry: () => void;

  /** e.g. "Zen Mode", "Practice", "Study Area". */
  readonly modeLabel: string;
  /** Loaded so far — Zen keeps routing more in, so the boxes and tracking table grow with it. */
  readonly questions: readonly PracticeSessionFrameQuestion[];
  /** One entry per question, in `questions` order. */
  readonly questionStatuses: readonly QuestionDotStatus[];
  readonly flaggedQuestionIds: readonly string[];
  readonly currentIndex: number;
  readonly onJumpTo: (index: number) => void;
  readonly onPrevious: () => void;
  readonly onNext: () => void;
  /** A timed TARGETED session's time left and full limit, in seconds — `null` for untimed
   *  sessions, which show elapsed time instead. */
  readonly remainingSeconds: number | null;
  readonly totalSeconds: number | null;
  readonly onFinishConfirmed: () => void;
  /** Runs scratch code for the Compiler tool. */
  readonly onRunScratchCode: (language: string, sourceCode: string) => Promise<string>;
  /** Code and diagram questions get a wider column. */
  readonly wide?: boolean;
  /** Syllabus practice only: the current question's topic, shown above the question list —
   *  `trail` is its parents (e.g. "M1 › Software Development › 1.2 Requirements"), `title` the
   *  topic itself. Omitted in Zen Mode, which puts the full path in the question's own heading. */
  readonly topic?: PracticeSessionTopic | null;
  /** The AI Grading Usage bar (`<AiTokensBar strip />`), filling the header's middle, between the
   *  timer and the zoom control — omitted entirely while its data hasn't loaded yet. */
  readonly aiTokensBar?: React.ReactNode;
  /** Running sum of `grading.pointsAwarded` over every graded slot so far — shown big and bold
   *  above the Tracking progress label, updating live as each answer is graded. */
  readonly scoreEarned: number;
  /** Running sum of `item.maxPoints` over those same graded slots. */
  readonly scoreMax: number;
  /** Replaces the Live score box's title and value (a Simulation Exam hides the score under
   *  feedback at the end, and shows earned points out of the whole paper total otherwise). Omit
   *  for the default "Live score {scoreEarned} / {scoreMax}". */
  readonly liveScore?: { title: string; value: string };
  readonly children: React.ReactNode;
}

/** The topic heading for the question panel — see `PracticeSessionFrameProps.topic`. */
export interface PracticeSessionTopic {
  trail: string;
  title: string;
}

/**
 * @description The shared frame for every practice session — Zen Mode, Library practice and
 * Study Plan sessions — following the Mock Exam screen: a header with the elapsed time (or the
 * countdown for a timed session) and text size; a dotted problem-solving area; and a footer with
 * the question-list toggle, a round tools button that slides out Calculator/Compiler/UML,
 * Previous/Next and End session. The question list is a grid of numbered boxes — filled green
 * when right, red when wrong, grey when answered without a verdict, plain otherwise, with a red
 * dot when flagged and a black outline on the current one — with a Tracking
 * progress table under it that recounts as new questions are routed in. Rendered once by the host
 * so the timer, text size and open panels survive switching between question types.
 */
export function PracticeSessionFrame({
  status,
  error,
  onRetry,
  modeLabel,
  questions,
  questionStatuses,
  flaggedQuestionIds,
  currentIndex,
  onJumpTo,
  onPrevious,
  onNext,
  remainingSeconds,
  totalSeconds,
  onFinishConfirmed,
  onRunScratchCode,
  wide = false,
  topic = null,
  aiTokensBar,
  scoreEarned,
  scoreMax,
  liveScore,
  children,
}: PracticeSessionFrameProps): React.JSX.Element {
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(EXAM_DEFAULT_ZOOM);
  const [listOpen, setListOpen] = useState(true);
  const [finishOpen, setFinishOpen] = useState(false);
  const tools = useExamTools(onRunScratchCode);

  useEffect(() => {
    const interval = setInterval(() => setElapsedSeconds((seconds) => seconds + 1), 1000);
    return () => clearInterval(interval);
  }, []);

  const flaggedSet = new Set(flaggedQuestionIds);
  const answeredCount = questionStatuses.filter(
    (entry) => entry !== 'unanswered' && entry !== 'viewed',
  ).length;
  const timed = remainingSeconds !== null && totalSeconds !== null && totalSeconds > 0;
  const elapsedPercent = timed
    ? Math.min(100, Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100))
    : 0;

  const modules = trackingRows(questions, questionStatuses, flaggedSet);

  return (
    <div className="flex h-screen w-full flex-col overflow-hidden bg-pb-surface text-[13px] text-pb-ink">
      <header className="flex h-16 min-w-0 shrink-0 items-center gap-2 border-b border-pb-border bg-pb-surface px-3 sm:gap-3.5 sm:px-5">
        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => setFinishOpen(true)}
            aria-label="End session"
            title="End session"
            className="flex items-center gap-2.5 rounded-lg"
          >
            <PbBrandMark size={26} />
            <span className="text-[15px] font-bold tracking-[-0.01em]">{modeLabel}</span>
          </button>
        </div>

        <div
          role="timer"
          className="relative flex h-[34px] shrink-0 items-center gap-2 overflow-hidden rounded-full border border-pb-border bg-pb-surface px-3.5"
        >
          {timed ? (
            <div
              className="absolute inset-y-0 left-0 bg-pb-track-fill transition-[width] duration-1000 ease-linear"
              style={{ width: `${elapsedPercent}%` }}
            />
          ) : null}
          <svg
            viewBox="0 0 24 24"
            className="relative size-3.5"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="13" r="8" />
            <path d="M12 9v4l2.5 2.5M9 2h6" />
          </svg>
          <span className="relative text-[12px] font-bold whitespace-nowrap tabular-nums">
            {timed
              ? `${formatCountdown(remainingSeconds)} / ${formatCountdown(totalSeconds)}`
              : formatCountdown(elapsedSeconds)}
          </span>
        </div>

        <div className="hidden min-w-0 flex-1 justify-center sm:flex">
          <div className={`w-full ${wide ? 'max-w-[1160px]' : 'max-w-[1000px]'}`}>
            {aiTokensBar}
          </div>
        </div>

        <ExamZoomControl level={zoomLevel} onChange={setZoomLevel} />
      </header>

      <div className="relative flex min-h-0 flex-1">
        {listOpen ? (
          <aside className="absolute inset-y-0 left-0 z-10 flex w-[268px] shrink-0 flex-col border-r border-pb-border bg-pb-surface-2 shadow-[0_12px_32px_rgba(53,53,53,0.08)] lg:static lg:shadow-none">
            <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-auto px-3.5 pt-[18px] pb-3">
              {topic ? (
                <div className="mb-3 flex flex-col gap-1 rounded-2xl border border-pb-border bg-pb-surface px-3.5 py-3">
                  <span className="text-[11px] leading-snug text-pb-muted">{topic.trail}</span>
                  <span className="text-[13px] leading-snug font-bold text-pb-ink">
                    {topic.title}
                  </span>
                </div>
              ) : null}
              <div className="px-1.5 pb-2 text-[12px] font-bold">Questions</div>
              <div className="grid grid-cols-6 gap-1.5 px-1.5">
                {questions.map((question, index) => (
                  <QuestionBox
                    key={question.id}
                    number={index + 1}
                    current={index === currentIndex}
                    flagged={flaggedSet.has(question.id)}
                    status={questionStatuses[index] ?? 'unanswered'}
                    onClick={() => onJumpTo(index)}
                  />
                ))}
              </div>
              <div className="px-1.5 pt-2.5 text-[12px] text-pb-muted">
                {answeredCount} of {questions.length} answered
              </div>
            </div>

            <div className="flex flex-col gap-2 border-t border-pb-border px-3.5 pt-3.5 pb-4">
              <div className="flex flex-col gap-1.5 rounded-[14px] border border-pb-border bg-pb-surface px-3.5 py-3">
                <p className="text-[10px] font-bold tracking-wider text-pb-muted uppercase">
                  {liveScore?.title ?? 'Live score'}
                </p>
                <div className="text-[26px] font-extrabold tracking-[-0.02em] tabular-nums text-pb-ink">
                  {liveScore?.value ?? `${scoreEarned} / ${scoreMax}`}
                </div>
              </div>
              <div className="overflow-hidden rounded-[14px] border border-pb-border bg-pb-surface text-[11px]">
                <div className="grid grid-cols-[minmax(0,1fr)_40px] border-b border-pb-border bg-pb-surface-2 font-semibold text-pb-muted">
                  <span className="px-2.5 py-1.5">Module</span>
                  <span className="py-[7px] text-center">Total</span>
                </div>
                {modules.map((row) => (
                  <div
                    key={row.code}
                    className="grid grid-cols-[minmax(0,1fr)_40px] border-b border-pb-divider tabular-nums"
                  >
                    <span className="truncate px-2.5 py-1.5">
                      <b className="font-bold">{row.code}</b> {row.label}
                    </span>
                    <span className="py-1.5 text-center text-pb-muted">{row.total}</span>
                  </div>
                ))}
                <div className="grid grid-cols-[minmax(0,1fr)_40px] bg-pb-track-row font-bold tabular-nums">
                  <span className="px-2.5 py-1.5">All</span>
                  <span className="py-[7px] text-center">{questions.length}</span>
                </div>
              </div>
            </div>
          </aside>
        ) : null}

        {/* Main column: the question area, with the docked Compiler/Diagram panel (if open) under it. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <main className="flex min-h-0 min-w-0 flex-1 flex-col overflow-auto bg-pb-surface-2 bg-[radial-gradient(rgba(53,53,53,0.1)_1px,transparent_1px)] bg-size-[16px_16px] px-[22px] pt-[18px] pb-[22px]">
            {status === 'success' ? (
              <section
                className={`mx-auto w-full rounded-[20px] border border-pb-border bg-pb-surface px-6 pt-[22px] pb-6 ${
                  wide ? 'max-w-[1160px]' : 'max-w-[1000px]'
                }`}
                style={{ zoom: ZOOM_SCALE[zoomLevel] ?? 1 }}
              >
                {children}
              </section>
            ) : status === 'error' ? (
              <div className="m-auto flex max-w-[360px] flex-col items-center gap-3 text-center">
                <p className="text-sm font-semibold">Couldn&apos;t load this session</p>
                <p className="text-xs text-pb-muted">
                  {error?.message ?? 'Something went wrong while loading your questions.'}
                </p>
                <button
                  type="button"
                  onClick={onRetry}
                  className="h-9 rounded-full bg-pb-action px-5 text-[12px] font-semibold text-pb-surface transition-colors duration-200 hover:bg-pb-action-hover"
                >
                  Retry
                </button>
              </div>
            ) : (
              <div
                className="mx-auto flex w-full max-w-[1000px] flex-col gap-4 rounded-[20px] border border-pb-border bg-pb-surface p-6"
                aria-busy="true"
              >
                <div className="h-5 w-1/3 animate-pulse rounded bg-pb-surface-3" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-pb-surface-3" />
                {[0, 1, 2, 3].map((index) => (
                  <div key={index} className="h-12 animate-pulse rounded-[14px] bg-pb-surface-2" />
                ))}
              </div>
            )}
          </main>
          {tools.docks}
        </div>
      </div>

      {tools.popover}

      {/* Phones: compact "‹" / "›" / "End" labels, no divider and tighter padding, so the
       * row fits a 375px screen instead of the buttons overlapping. */}
      <footer className="relative flex h-16 shrink-0 items-center gap-2 border-t border-pb-border bg-pb-surface px-3 sm:gap-2.5 sm:px-5">
        <button
          type="button"
          onClick={() => setListOpen((open) => !open)}
          aria-expanded={listOpen}
          aria-label={listOpen ? 'Hide question list' : 'Show question list'}
          title={listOpen ? 'Hide question list' : 'Show question list'}
          className={`flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[12px] font-semibold whitespace-nowrap transition-colors duration-200 hover:border-pb-ink ${
            listOpen ? 'border-pb-ink bg-pb-track-row' : 'border-pb-border bg-pb-surface'
          }`}
        >
          <svg
            viewBox="0 0 24 24"
            className="size-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <rect x="3" y="4" width="18" height="16" rx="2.5" />
            <path d="M9 4v16" />
          </svg>
          <span className="hidden sm:inline">Questions</span>
        </button>
        <div className="hidden md:block">{tools.buttons}</div>
        <div className="flex-1" />
        <button
          type="button"
          onClick={onPrevious}
          disabled={currentIndex === 0}
          className={NAV_BUTTON_CLASS}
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
          onClick={onNext}
          disabled={currentIndex >= questions.length - 1}
          className={NAV_BUTTON_CLASS}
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
          onClick={() => setFinishOpen(true)}
          className="h-9 rounded-full border-[1.5px] border-pb-red-600 bg-pb-red-600 px-5 text-[12px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:border-pb-red-700 hover:bg-pb-red-700 max-sm:px-4"
        >
          <span className="sm:hidden">End</span>
          <span className="hidden sm:inline">End session</span>
        </button>
      </footer>

      <PracticeZenExitModal
        open={finishOpen}
        unansweredCount={questions.length - answeredCount}
        onClose={() => setFinishOpen(false)}
        onConfirm={() => {
          setFinishOpen(false);
          onFinishConfirmed();
        }}
      />
    </div>
  );
}

const NAV_BUTTON_CLASS =
  'h-9 rounded-full border-[1.5px] border-pb-ink bg-pb-surface px-3.5 text-[12px] sm:px-[18px] font-semibold whitespace-nowrap text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3 disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-pb-surface';

interface TrackingRow {
  code: string;
  label: string;
  left: number;
  review: number;
  total: number;
}

/** Per-area counts over only the questions already *encountered* (viewed or answered) so far, in
 *  syllabus order (M1–M4) — a question never opened yet doesn't belong to any module's count even
 *  though it's already loaded. The footer "All" row (outside this function) still totals every
 *  loaded question, encountered or not. */
function trackingRows(
  questions: readonly PracticeSessionFrameQuestion[],
  statuses: readonly QuestionDotStatus[],
  flagged: ReadonlySet<string>,
): TrackingRow[] {
  const rows = new Map<string, TrackingRow>();
  questions.forEach((question, index) => {
    const status = statuses[index] ?? 'unanswered';
    if (status === 'unanswered') return;
    const code = question.areaCode ?? '—';
    const row = rows.get(code) ?? {
      code,
      label: MOCK_EXAM_SUBJECT_SHORT_NAME[code] ?? question.areaName ?? 'Other',
      left: 0,
      review: 0,
      total: 0,
    };
    row.total += 1;
    if (status === 'viewed') row.left += 1;
    if (flagged.has(question.id)) row.review += 1;
    rows.set(code, row);
  });
  return [...rows.values()].sort((a, b) => a.code.localeCompare(b.code));
}

/** One numbered box in the question list. The fill is the result: a solid dark green when right,
 *  dark red when wrong, dark amber when answered but not marked (no instant feedback, or
 *  ungraded) — same darkest-intensity tone as the dashboard's activity heatmap, all three
 *  borderless with white numbers — a solid mid-grey when viewed but not yet answered, plain and
 *  outlined when never viewed. Flagged adds a red dot at the top right; the current question gets
 *  a black outline on top of whichever fill applies. */
function QuestionBox({
  number,
  current,
  flagged,
  status,
  onClick,
}: {
  number: number;
  current: boolean;
  flagged: boolean;
  status: QuestionDotStatus;
  onClick: () => void;
}): React.JSX.Element {
  const answered = status === 'correct' || status === 'wrong' || status === 'ungraded';
  const viewed = status === 'viewed';
  const fill =
    status === 'correct'
      ? 'bg-pb-green-700 text-white'
      : status === 'wrong'
        ? 'bg-pb-red-700 text-white'
        : status === 'ungraded'
          ? 'bg-pb-amber-700 text-white'
          : viewed
            ? 'bg-pb-disabled text-pb-ink'
            : 'bg-pb-surface text-pb-muted';
  const border = current
    ? 'border-2 border-pb-ink'
    : answered
      ? 'border border-transparent'
      : viewed
        ? 'border border-pb-disabled'
        : 'border border-pb-border';
  const verdict = status === 'correct' ? 'correct' : status === 'wrong' ? 'incorrect' : null;
  const label = `Question ${number}${current ? ' · current' : ''} · ${
    answered ? 'answered' : viewed ? 'viewed' : 'not answered'
  }${flagged ? ' · flagged' : ''}${verdict ? ` · ${verdict}` : ''}`;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={current ? 'step' : undefined}
      title={label}
      className={`relative h-[34px] rounded-[10px_10px_10px_3px] text-[12px] font-bold tabular-nums transition-colors duration-200 hover:border-pb-ink ${fill} ${border}`}
    >
      {number}
      {flagged ? (
        <span
          aria-hidden="true"
          className="absolute -top-[3px] -right-[3px] size-[9px] rounded-full border-2 border-pb-surface bg-pb-red-600"
        />
      ) : null}
    </button>
  );
}
