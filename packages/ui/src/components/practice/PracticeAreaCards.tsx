import type { PracticeRecentSession } from '@topsprep/types';
import { useState } from 'react';
import { PlayIcon } from '../icons/PlayIcon';
import { PbButton } from '../pebble/PbButton';
import { PbPagination } from '../pebble/PbPagination';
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
  /** Zen Mode is the green card; Mock Exam is a plain surface card (SCREEN_SPECS.md §S6). */
  readonly tone?: 'green' | 'surface';
  readonly onStart?: () => void;
  /** Grays the card and blocks clicks/keyboard activation — e.g. during the Mock Exam
   *  post-submission cooldown. */
  readonly disabled?: boolean;
  /** An optional status pill shown next to the eyebrow, e.g. a live cooldown countdown. */
  readonly statusChip?: React.ReactNode;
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
  tone = 'surface',
  onStart,
  disabled = false,
  statusChip,
}: PracticeModeCardProps): React.JSX.Element {
  return (
    <div
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
      onClick={disabled ? undefined : onStart}
      onKeyDown={(event) => {
        if (disabled) return;
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onStart?.();
        }
      }}
      className={`relative flex min-w-0 flex-1 flex-col gap-3 rounded-[22px] border p-6 transition-[background,border-color] duration-200 sm:h-[318px] ${
        disabled
          ? `cursor-not-allowed border-pb-ink bg-pb-surface`
          : `cursor-pointer ${TONE_CLASSES[tone]}`
      }`}
    >
      <div
        className={disabled ? 'flex flex-col gap-3 opacity-60 grayscale' : 'flex flex-col gap-3'}
      >
        <span className="flex size-14 items-center justify-center rounded-[18px] border border-pb-border-strong bg-pb-surface text-pb-green-700">
          {icon}
        </span>

        <div>
          <p className="text-[12px] text-pb-muted">{eyebrow}</p>
          <p className="mt-0.5 text-[24px] leading-[1.2] font-extrabold tracking-[-0.01em] text-pb-ink">
            {title}
          </p>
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
      </div>

      {statusChip ? <span className="absolute top-6 right-6">{statusChip}</span> : null}

      {/* Pinned to the card's bottom-right corner (not the flex flow) so it lands in the same
       * spot on both cards regardless of how much content sits above it. */}
      <span
        aria-hidden="true"
        className={`absolute right-6 bottom-6 flex size-14 shrink-0 items-center justify-center rounded-full bg-pb-ink text-pb-surface ${
          disabled ? 'opacity-60 grayscale' : ''
        }`}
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
  /** Empty-state shortcuts into the two mode cards above (SCREEN_SPECS.md §S6). */
  readonly onStartZen?: () => void;
  readonly onStartMockExam?: () => void;
  /** Disables the "Start Mock Exam" shortcut — e.g. during the post-submission cooldown. */
  readonly mockExamDisabled?: boolean;
}

/** Session lists page at 5 per page (Standards §6.10). */
const SESSIONS_PAGE_SIZE = 5;

function sessionMeta(session: PracticeRecentSession): string {
  return `${session.scoreLabel} · ${session.questionCount} question${session.questionCount === 1 ? '' : 's'}`;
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
  onStartZen,
  onStartMockExam,
  mockExamDisabled = false,
}: RecentSessionsListProps): React.JSX.Element {
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [page, setPage] = useState(1);
  // `sessions` is always newest-first (the backend's own order).
  const sortedSessions = sortOrder === 'newest' ? sessions : [...sessions].reverse();
  const orderedSessions = sortedSessions.slice(
    (page - 1) * SESSIONS_PAGE_SIZE,
    page * SESSIONS_PAGE_SIZE,
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">Recent sessions</p>
          {sessions.length > 0 ? (
            <p className="mt-1 text-[12px] text-pb-muted">
              {sessions.length} session{sessions.length === 1 ? '' : 's'}
            </p>
          ) : null}
        </div>
        {sessions.length > 1 ? (
          <PbSegmented
            aria-label="Sort recent sessions"
            activeId={sortOrder}
            onChange={(id) => {
              setSortOrder(id as 'newest' | 'oldest');
              setPage(1);
            }}
            options={[
              { id: 'newest', label: 'Newest first' },
              { id: 'oldest', label: 'Oldest first' },
            ]}
          />
        ) : null}
      </div>

      {sessions.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-pb-border-strong px-6 py-8 text-center">
          <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
            Your sessions appear after you practice
          </p>
          <p className="mt-1 max-w-sm text-[12px] text-pb-muted">
            Answer a few questions — Zen Mode or a Mock Exam — and your sessions show up here,
            newest first.
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <PbButton
              variant="secondary"
              size="md"
              className="!border-0 !bg-pb-surface-3 hover:!bg-pb-border"
              onClick={onStartZen}
            >
              Try Zen Mode
            </PbButton>
            <PbButton
              variant="green"
              size="md"
              disabled={mockExamDisabled}
              onClick={onStartMockExam}
            >
              Start Mock Exam
            </PbButton>
          </div>
        </div>
      ) : (
        <>
          <PbTimelineList
            aria-label="Recent sessions"
            entries={orderedSessions.map((session): PbTimelineEntry => ({
              id: session.id,
              dateLabel: session.dateLabel,
              timeLabel: session.timeLabel,
              title: session.label,
              meta: sessionMeta(session),
              // `sessions` is always newest-first (the backend's own order) — mark that same
              // entry regardless of sort order or which page is showing.
              isNewest: session === sessions[0],
              onClick: session.href && onOpenSession ? () => onOpenSession(session) : undefined,
            }))}
          />
          <PbPagination
            page={page}
            pageSize={SESSIONS_PAGE_SIZE}
            totalItems={sessions.length}
            onPageChange={setPage}
          />
        </>
      )}
    </div>
  );
}
