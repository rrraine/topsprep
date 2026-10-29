import type { PracticeRecentSession } from '@topsprep/types';
import { useState } from 'react';
import { PbSegmented } from '../pebble/PbSegmented';
import { PbTimelineList, type PbTimelineEntry } from '../pebble/PbTimelineList';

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
  /** Mock Exam's weekly allowance chip (SCREEN_SPECS.md §S6), e.g. "1 of 1 left this week"
   * (green) or "Used this week" (neutral). Rendered top-right, next to the icon. */
  readonly allowanceChip?: { label: string; tone: 'available' | 'used' };
  /** Dims the whole card (0.5 opacity, Standards §6.3) and disables the Start button once the
   * weekly allowance is used. */
  readonly disabled?: boolean;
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
  allowanceChip,
  disabled = false,
}: PracticeModeCardProps): React.JSX.Element {
  return (
    <div
      className={`relative flex min-w-0 flex-1 flex-col gap-4 rounded-[22px] border bg-pb-surface p-6 ${
        recommended ? 'border-pb-green-200' : 'border-pb-border'
      } ${disabled ? 'pointer-events-none opacity-50' : ''}`}
    >
      {recommended ? (
        <span className="absolute -top-3 left-5 rounded-full bg-pb-green-100 px-3 py-1 text-[10px] font-bold tracking-wide text-pb-green-700 uppercase">
          Recommended
        </span>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <span className="flex size-12 items-center justify-center rounded-xl bg-pb-surface-3 text-pb-ink">
          {icon}
        </span>
        {allowanceChip ? (
          <span
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
              allowanceChip.tone === 'available'
                ? 'bg-pb-green-100 text-pb-green-700'
                : 'bg-pb-surface-3 text-pb-muted'
            }`}
          >
            {allowanceChip.label}
          </span>
        ) : null}
      </div>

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
        disabled={disabled}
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

/** `student/practice/overview` already returns at most this many sessions, newest first
 * (`RECENT_SESSION_LIMIT` in apps/api/src/student) — there's currently no "more than this"
 * history to page through, so the sort toggle (Standards §6.11) reverses this one page rather
 * than driving real pagination yet. */
const MAX_VISIBLE_SESSIONS = 5;

function sessionMeta(session: PracticeRecentSession): string {
  return `${session.mode} · ${session.questionCount} question${session.questionCount === 1 ? '' : 's'}`;
}

function sessionResult(session: PracticeRecentSession): string {
  return session.accuracyPercent === null ? '—' : `${session.accuracyPercent}%`;
}

/**
 * @description "Recent sessions" (SCREEN_SPECS.md §S6): a heading with a count, a newest/oldest
 * sort toggle, and the shared timeline list (`PbTimelineList`, Standards §6.11) — one row per
 * past session, opening its Results/Mock result page.
 * @param props - The student's recent sessions (empty by default).
 */
export function RecentSessionsList({
  sessions,
  onOpenSession,
}: RecentSessionsListProps): React.JSX.Element {
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const visibleSessions = sessions.slice(0, MAX_VISIBLE_SESSIONS);
  const orderedSessions = sortOrder === 'newest' ? visibleSessions : [...visibleSessions].reverse();

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] font-bold text-pb-ink">
          Recent sessions {sessions.length > 0 ? `(${sessions.length})` : ''}
        </p>
        {sessions.length > 1 ? (
          <PbSegmented
            aria-label="Sort recent sessions"
            activeId={sortOrder}
            onChange={(id) => setSortOrder(id as 'newest' | 'oldest')}
            options={[
              { id: 'newest', label: 'Newest first' },
              { id: 'oldest', label: 'Oldest first' },
            ]}
          />
        ) : null}
      </div>

      {sessions.length === 0 ? (
        <div className="flex flex-col items-center gap-1 rounded-2xl border border-dashed border-pb-border-strong bg-pb-surface px-6 py-10 text-center">
          <p className="text-[13px] font-semibold text-pb-ink">
            No sessions yet — start practicing to see your history here
          </p>
        </div>
      ) : (
        <PbTimelineList
          aria-label="Recent sessions"
          entries={orderedSessions.map((session, index): PbTimelineEntry => ({
            id: session.id,
            dateLabel: session.dateLabel,
            title: session.label,
            meta: sessionMeta(session),
            result: sessionResult(session),
            // `visibleSessions` is always newest-first (the backend's own order) — mark that
            // same entry regardless of how `orderedSessions` displays it.
            isNewest: orderedSessions[index] === visibleSessions[0],
            onClick: session.href && onOpenSession ? () => onOpenSession(session) : undefined,
          }))}
        />
      )}
    </div>
  );
}
