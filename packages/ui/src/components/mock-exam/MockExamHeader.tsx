'use client';

import { ExamZoomControl } from '../exam/ExamZoomControl';
import { PbBrandMark } from '../pebble/PbBrand';

/** Formats whole seconds as `hh:mm:ss`, clamped at 0 — never renders negative time. */
export function formatCountdown(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const seconds = clamped % 60;
  return [hours, minutes, seconds].map((part) => part.toString().padStart(2, '0')).join(':');
}

/** "Oct 25, 2026" — the header's Test date. */
function formatTestDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

export interface MockExamHeaderProps {
  /** Seconds left; `null` means the attempt has no time limit, so no timer is shown. */
  readonly remainingSeconds: number | null;
  /** The paper's full time limit — the timer's "/ 02:30:00" and its elapsed fill. */
  readonly totalSeconds: number;
  /** ISO 8601 attempt start — shown as the Test date. */
  readonly startedAt: string;
  /** This student's Nth Mock Exam — shown zero-padded as the Session no. */
  readonly sessionNumber: number;
  readonly zoomLevel: number;
  readonly onZoomChange: (level: number) => void;
  /** Opens the "Quit the mock exam?" dialog — wired to the logo/title. */
  readonly onExit: () => void;
  /** The exam's name beside the logo. Defaults to "Mock Exam". */
  readonly title?: string;
  /** The ink chip after the title. Defaults to "Timed · scored". */
  readonly chipLabel?: string;
  /** Accessible name of the logo/title quit control. Defaults to "Quit the mock exam". */
  readonly exitLabel?: string;
}

/**
 * @description The Mock Exam header (prototype `isExam` header, mock mode; SCREEN_SPECS.md §S8):
 * Pebble mark, "Mock Exam" and the ink "Timed · scored" chip; a timer pill whose light-mint fill
 * grows with elapsed time, reading "remaining / total"; "Time remaining"; then, at the right, the
 * text-size control and "Test date … | Session no. …". The logo/title doubles as the quit control.
 */
export function MockExamHeader({
  remainingSeconds,
  totalSeconds,
  startedAt,
  sessionNumber,
  zoomLevel,
  onZoomChange,
  onExit,
  title = 'Mock Exam',
  chipLabel = 'Timed · scored',
  exitLabel = 'Quit the mock exam',
}: MockExamHeaderProps): React.JSX.Element {
  const elapsedPercent =
    remainingSeconds !== null && totalSeconds > 0
      ? Math.min(100, Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100))
      : 0;

  return (
    <header className="flex h-16 min-w-0 shrink-0 items-center gap-2 border-b border-pb-border bg-pb-surface px-3 sm:gap-3.5 sm:px-5">
      <div className="flex shrink-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onExit}
          aria-label={exitLabel}
          title={exitLabel}
          className="flex items-center gap-2.5 rounded-lg"
        >
          <PbBrandMark size={26} />
          <span className="text-[15px] font-bold tracking-[-0.01em] text-pb-ink">{title}</span>
        </button>
        <span className="hidden rounded-full bg-pb-ink px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-surface sm:inline">
          {chipLabel}
        </span>
      </div>

      {remainingSeconds === null ? (
        <span className="hidden min-w-0 truncate text-[12px] text-pb-muted md:inline">
          No time limit
        </span>
      ) : (
        <>
          <div
            role="timer"
            aria-label={`${formatCountdown(remainingSeconds)} remaining of ${formatCountdown(totalSeconds)}`}
            className="relative flex h-[34px] shrink-0 items-center gap-2 overflow-hidden rounded-full border border-pb-border bg-pb-surface px-3.5"
          >
            <div
              className="absolute inset-y-0 left-0 bg-pb-track-fill transition-[width] duration-1000 ease-linear"
              style={{ width: `${elapsedPercent}%` }}
            />
            <svg
              viewBox="0 0 24 24"
              className="relative size-3.5 text-pb-ink"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="13" r="8" />
              <path d="M12 9v4l2.5 2.5M9 2h6" />
            </svg>
            <span className="relative text-[12px] font-bold whitespace-nowrap text-pb-ink tabular-nums">
              {formatCountdown(remainingSeconds)} / {formatCountdown(totalSeconds)}
            </span>
          </div>
          <span className="hidden min-w-0 truncate text-[12px] text-pb-muted md:inline">
            Time remaining
          </span>
        </>
      )}

      <div className="min-w-0 flex-1" />

      <ExamZoomControl level={zoomLevel} onChange={onZoomChange} />

      <div className="hidden min-w-0 items-center gap-3.5 overflow-hidden text-[12px] whitespace-nowrap text-pb-muted lg:flex">
        <span>
          Test date <b className="font-semibold text-pb-ink">{formatTestDate(startedAt)}</b>
        </span>
        <span className="h-3.5 w-px bg-pb-border" />
        <span>
          Session no.{' '}
          <b className="font-semibold text-pb-ink">{String(sessionNumber).padStart(3, '0')}</b>
        </span>
      </div>
    </header>
  );
}
