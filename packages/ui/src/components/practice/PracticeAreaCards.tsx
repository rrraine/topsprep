import type { PracticeRecentSession } from '@topsprep/types';
import { useState } from 'react';
import { PlayIcon } from '../icons/PlayIcon';
import { PbSegmented } from '../pebble/PbSegmented';
import { PbTimelineList, type PbTimelineEntry } from '../pebble/PbTimelineList';

// ---------------------------------------------------------------------------
// Mode selection cards
// ---------------------------------------------------------------------------

export interface PracticeModeCardProps {
  readonly icon: React.ReactNode;
  readonly title: string;
  /** e.g. "No clock · no pressure" (Zen) or "Real TOPCIT simulation" (Mock Exam). */
  readonly eyebrow: string;
  readonly description: string;
  /** Short pill labels, e.g. `['Untimed', 'Instant feedback']` or
   * `['75 questions', '150 min', 'Scored']`. */
  readonly chips: string[];
  /** The small muted line under the chips, e.g. "Once a week · resets Mon, Oct 26" or (once
   * used) "Next mock unlocks Mon, Oct 26". */
  readonly note?: string;
  /** Zen Mode is the green card; Mock Exam is a plain surface card (SCREEN_SPECS.md §S6). */
  readonly tone?: 'green' | 'surface';
  readonly onStart?: () => void;
  /** Mock Exam's weekly allowance chip (SCREEN_SPECS.md §S6), e.g. "1 of 1 left this week"
   * (green) or "Used this week" (neutral). Rendered top-right, next to the icon. */
  readonly allowanceChip?: { label: string; tone: 'available' | 'used' };
  /** Dims the whole card (0.5 opacity, Standards §6.3) and disables the click once the weekly
   * allowance is used. */
  readonly disabled?: boolean;
}

const TONE_CLASSES: Record<'green' | 'surface', string> = {
  green: 'border-pb-green-200 bg-pb-green-50 hover:border-pb-ink hover:bg-pb-green-100',
  surface: 'border-pb-border bg-pb-surface hover:border-pb-ink hover:bg-pb-surface-2',
};

const CHIP_TONE_CLASSES: Record<'green' | 'surface', string> = {
  green: 'bg-pb-surface text-pb-ink',
  surface: 'bg-pb-surface-3 text-pb-ink',
};

/**
 * @description Clickable mode-selection card used for both Zen Mode and Mock Exam
 * (SCREEN_SPECS.md §S6): icon, eyebrow, title, description, a row of feature chips, and a
 * decorative round play button — the whole card is the click target (clickable-card rule), not
 * the button. Static marketing/descriptive content (not per-student data), so unlike most other
 * cards in this app it renders fully as designed with no empty state.
 * @param props - Card copy, tone, and the Start handler.
 */
export function PracticeModeCard({
  icon,
  title,
  eyebrow,
  description,
  chips,
  note,
  tone = 'surface',
  onStart,
  allowanceChip,
  disabled = false,
}: PracticeModeCardProps): React.JSX.Element {
  return (
    <div
      role="button"
      tabIndex={disabled ? undefined : 0}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onStart}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onStart?.();
        }
      }}
      className={`relative flex min-w-0 flex-1 cursor-pointer flex-col gap-3 rounded-[22px] border p-6 transition-[background,border-color] duration-200 sm:h-[318px] ${TONE_CLASSES[tone]} ${
        disabled ? 'pointer-events-none opacity-50' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="flex size-12 items-center justify-center rounded-full bg-pb-surface text-pb-green-700">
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

      <div>
        <p className="text-[12px] text-pb-muted">{eyebrow}</p>
        <p className="mt-0.5 text-[20px] font-bold text-pb-ink">{title}</p>
      </div>

      <p className="text-[13px] leading-relaxed text-pb-muted">{description}</p>

      <div className="flex flex-wrap gap-1.5">
        {chips.map((chip) => (
          <span
            key={chip}
            className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${CHIP_TONE_CLASSES[tone]}`}
          >
            {chip}
          </span>
        ))}
      </div>

      {note ? <p className="pr-16 text-[11px] text-pb-muted">{note}</p> : null}

      {/* Pinned to the card's bottom-right corner (not the flex flow) so it lands in the same
       * spot on both cards regardless of how much content — chips, allowance, a note — sits
       * above it; before this, Zen Mode's shorter content left its button sitting higher than
       * Mock Exam's. */}
      <span
        aria-hidden="true"
        className="absolute right-6 bottom-6 flex size-14 shrink-0 items-center justify-center rounded-full bg-pb-ink text-pb-surface"
      >
        <PlayIcon className="size-4" />
      </span>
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
