import type { PracticeRecentSession } from '@topsprep/types';
import { SquareCheckIcon } from '../icons/SquareCheckIcon';

// ---------------------------------------------------------------------------
// Mode selection cards
// ---------------------------------------------------------------------------

export interface PracticeModeCardProps {
  readonly icon: React.ReactNode;
  readonly title: string;
  readonly tagLabel: string;
  readonly tagColorClasses: string;
  readonly description: string;
  readonly helperText: string;
  readonly ctaLabel: string;
  readonly onStart?: () => void;
  /** Shows a small "Recommended" ribbon in the top-left corner when `true`. */
  readonly recommended?: boolean;
}

/**
 * @description Generic mode-selection card used for both Zen Mode and Mock Exam: icon, title +
 * tag, description copy, a helper line, and a Start button. This is static marketing/descriptive
 * content (not per-student data), so unlike most other cards in this app it renders fully as
 * designed with no empty state.
 * @param props - Card copy, styling, and the Start handler.
 */
export function PracticeModeCard({
  icon,
  title,
  tagLabel,
  tagColorClasses,
  description,
  helperText,
  ctaLabel,
  onStart,
  recommended = false,
}: PracticeModeCardProps): React.JSX.Element {
  return (
    <div
      className={`relative flex min-w-0 flex-1 flex-col gap-4 rounded-[22px] border bg-pb-surface p-6 ${
        recommended ? 'border-pb-green-200' : 'border-pb-border'
      }`}
    >
      {recommended ? (
        <span className="absolute -top-3 left-5 rounded-full bg-pb-green-100 px-3 py-1 text-[10px] font-bold tracking-wide text-pb-green-700 uppercase">
          Recommended
        </span>
      ) : null}

      <span className="flex size-12 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-ink">
        {icon}
      </span>

      <div className="flex items-center gap-2">
        <p className="text-[18px] font-bold text-pb-ink">{title}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${tagColorClasses}`}
        >
          {tagLabel}
        </span>
      </div>

      <p className="text-[13px] leading-relaxed text-pb-ink">{description}</p>
      <p className="text-[12px] leading-relaxed text-pb-muted">{helperText}</p>

      <button
        type="button"
        onClick={onStart}
        className="mt-auto flex h-11 w-full items-center justify-center rounded-full border-[1.5px] border-pb-ink text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-2"
      >
        {ctaLabel}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Recent sessions
// ---------------------------------------------------------------------------

export interface RecentSessionsListProps {
  readonly sessions: PracticeRecentSession[];
  /** Opens a session that has somewhere to go (every completed session does, since Results/Mock
   *  result pages both exist now). */
  readonly onOpenSession?: (session: PracticeRecentSession) => void;
}

/** Caps how many rows this preview renders, regardless of how many the backend sends — this is a
 * "Recent Sessions preview" with no "View all"/full-history page to route overflow to. */
const MAX_VISIBLE_SESSIONS = 5;

/**
 * @description "Recent Sessions" list: one row per past session with an icon, session label,
 * mode/date/question-count meta, and an accuracy percentage (`—` when nothing was graded). Rows
 * open their result/Results page. Renders its empty state — no fabricated history — until the
 * student completes a Study Area, Zen Mode, Targeted, or Mock Exam session.
 * Shows at most `MAX_VISIBLE_SESSIONS` rows, most-recent first as given by the backend.
 * @param props - The student's recent sessions (empty by default).
 */
export function RecentSessionsList({
  sessions,
  onOpenSession,
}: RecentSessionsListProps): React.JSX.Element {
  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-pb-border-strong bg-pb-surface px-6 py-10 text-center">
        <p className="text-[13px] font-semibold text-pb-ink">
          No sessions yet — start practicing to see your history here
        </p>
      </div>
    );
  }

  const visibleSessions = sessions.slice(0, MAX_VISIBLE_SESSIONS);

  return (
    <div className="flex flex-col gap-2.5">
      {visibleSessions.map((session, index) => {
        const opensResult = Boolean(session.href && onOpenSession);
        const content = (
          <>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-pb-surface-3 text-pb-ink">
              <SquareCheckIcon className="size-[18px]" />
            </span>

            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-[13px] font-semibold text-pb-ink">{session.label}</p>
              <p className="truncate text-[12px] text-pb-muted">
                {session.mode} · {session.dateLabel} · {session.questionCount} question
                {session.questionCount === 1 ? '' : 's'}
              </p>
            </div>

            <p className="shrink-0 text-[13px] font-bold text-pb-ink tabular-nums">
              {session.accuracyPercent === null ? '—' : `${session.accuracyPercent}%`}
            </p>
          </>
        );
        const rowClass =
          'flex w-full items-center gap-3 rounded-xl border border-pb-border bg-pb-surface px-4 py-3.5 text-left transition-colors duration-200 motion-safe:animate-[progress-fade-up_280ms_ease-out_both]';
        return opensResult ? (
          <button
            key={session.id}
            type="button"
            onClick={() => onOpenSession?.(session)}
            className={`${rowClass} hover:border-pb-ink hover:bg-pb-surface-2`}
            style={{ animationDelay: `${index * 50}ms` }}
          >
            {content}
          </button>
        ) : (
          <div key={session.id} className={rowClass} style={{ animationDelay: `${index * 50}ms` }}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
