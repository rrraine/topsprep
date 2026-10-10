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
 * designed with no empty state. The Start button is always enabled but its `onStart` handler is
 * expected to route to a coming-soon page — there is no in-session quiz/exam UI yet.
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
      className={`relative flex min-w-0 flex-1 flex-col gap-4 rounded-2xl border bg-white p-6 ${
        recommended ? 'border-gold' : 'border-[#f3f4f6]'
      }`}
    >
      {recommended ? (
        <span className="absolute -top-3 left-5 rounded-full bg-gold px-3 py-1 text-[10px] font-bold tracking-wide text-[#101828] uppercase">
          Recommended
        </span>
      ) : null}

      <span className="flex size-12 items-center justify-center rounded-xl bg-gold/15 text-[#8a5a24]">
        {icon}
      </span>

      <div className="flex items-center gap-2">
        <p className="font-heading text-lg font-bold text-[#101828]">{title}</p>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${tagColorClasses}`}
        >
          {tagLabel}
        </span>
      </div>

      <p className="text-sm leading-relaxed text-[#364153]">{description}</p>
      <p className="text-xs leading-relaxed text-[#99a1af]">{helperText}</p>

      <button
        type="button"
        onClick={onStart}
        className="mt-auto flex h-11 w-full items-center justify-center rounded-full border border-gold text-sm font-semibold text-[#101828] transition-colors hover:bg-gold/10"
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
  /** Opens a session that has somewhere to go (`href` — a Mock Exam's result). */
  readonly onOpenSession?: (session: PracticeRecentSession) => void;
}

/** Caps how many rows this preview renders, regardless of how many the backend sends — this is a
 * "Recent Sessions preview" with no "View all"/full-history page to route overflow to. */
const MAX_VISIBLE_SESSIONS = 5;

/**
 * @description "Recent Sessions" list: one row per past session with an icon, session label,
 * mode/date/question-count meta, and an accuracy percentage (`—` when nothing was graded). Rows
 * with an `href` (Mock Exams) open their result. Renders its empty state — no fabricated history —
 * until the student completes a Study Area, Zen Mode, or Mock Exam session.
 * Shows at most `MAX_VISIBLE_SESSIONS` rows, most-recent first as given by the backend.
 * @param props - The student's recent sessions (empty by default).
 */
export function RecentSessionsList({
  sessions,
  onOpenSession,
}: RecentSessionsListProps): React.JSX.Element {
  if (sessions.length === 0) {
    return (
      <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-[#e5e7eb] bg-white px-6 py-10 text-center">
        <p className="text-sm font-semibold text-[#101828]">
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
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                session.mode === 'Mock Exam'
                  ? 'bg-[#f5ead9] text-[#8a5a24]'
                  : session.mode === 'Study Area'
                    ? 'bg-[#e3f0fb] text-[#1f5f9e]'
                    : 'bg-[#e3f5e6] text-[#1f7a3d]'
              }`}
            >
              <SquareCheckIcon className="size-[18px]" />
            </span>

            <div className="flex min-w-0 flex-1 flex-col">
              <p className="truncate text-sm font-semibold text-[#101828]">{session.label}</p>
              <p className="truncate text-xs text-[#99a1af]">
                {session.mode} · {session.dateLabel} · {session.questionCount} question
                {session.questionCount === 1 ? '' : 's'}
              </p>
            </div>

            <p className="shrink-0 text-sm font-bold text-[#101828] tabular-nums">
              {session.accuracyPercent === null ? '—' : `${session.accuracyPercent}%`}
            </p>
          </>
        );
        const rowClass =
          'flex w-full items-center gap-3 rounded-xl border border-[#f3f4f6] bg-white px-4 py-3.5 text-left motion-safe:animate-[progress-fade-up_280ms_ease-out_both]';
        return opensResult ? (
          <button
            key={session.id}
            type="button"
            onClick={() => onOpenSession?.(session)}
            className={`${rowClass} transition-colors hover:border-[#e5e7eb] hover:bg-[#fcfbf9]`}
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
