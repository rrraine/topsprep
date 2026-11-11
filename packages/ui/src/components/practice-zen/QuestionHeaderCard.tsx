'use client';

import { useState } from 'react';

export interface QuestionHeaderCardProps {
  /** e.g. "M1" — the number tile's content. Omit to hide the tile entirely (live Study Area/Zen
   * sessions don't carry a domain code on their question payload yet, only a topic name). */
  domainCode?: string;
  /** e.g. "M3 › Systems Architecture & Information Security › 3.1 Systems Architecture" — muted
   * trail above "Question N". Empty string renders nothing (Targeted's single-topic sessions
   * have no trail to show here). */
  categoryLabel: string;
  questionNumber: number;
  /** e.g. "Storage & RAID" — the topic's bare name (no syllabus code), muted, under
   * "Question N". */
  topicLabel: string;
  /** e.g. "Multiple choice · 5 pts". */
  typeAndPointsLabel: string;
  flagged: boolean;
  onToggleFlag: () => void;
  /** Standards §6.18 read-only view: Flag renders but does nothing — pass a no-op
   * `onToggleFlag`. */
  readOnly?: boolean;
}

/**
 * @description Question header row: an optional domain-code tile, the trail (`categoryLabel`)
 * over "Question N", and the topic's bare name (`topicLabel`) underneath it in small muted text,
 * on the left; the type/points chip and a red flag icon (filled once flagged) at the top right.
 */
export function QuestionHeaderCard({
  domainCode,
  categoryLabel,
  questionNumber,
  topicLabel,
  typeAndPointsLabel,
  flagged,
  onToggleFlag,
  readOnly = false,
}: QuestionHeaderCardProps): React.JSX.Element {
  const [flagPulseKey, setFlagPulseKey] = useState(0);

  function handleToggleFlag(): void {
    setFlagPulseKey((key) => key + 1);
    onToggleFlag();
  }

  const flagLabel = flagged ? 'Flagged for review' : 'Flag for review';

  return (
    // No `flex-wrap`: a long label (Zen's full syllabus path) wraps inside the left column instead
    // of pushing the type chip and flag down onto their own line.
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 flex-1 items-center gap-3.5">
        {domainCode ? (
          <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] border border-pb-border text-[15px] font-bold text-pb-ink">
            {domainCode}
          </span>
        ) : null}
        <div className="flex min-w-0 flex-col gap-0.5">
          {/* Wraps rather than truncates — Zen's trail is the full domain/section path. */}
          {categoryLabel ? (
            <p className="text-[12px] leading-snug font-medium text-pretty text-pb-muted">
              {categoryLabel}
            </p>
          ) : null}
          <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
            Question {questionNumber}
          </p>
          {topicLabel ? (
            <p className="text-[12px] leading-snug font-medium text-pretty text-pb-muted">
              {topicLabel}
            </p>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-3">
        <span className="rounded-full border border-pb-track-row-border bg-pb-track-row px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-track-fill-ink">
          {typeAndPointsLabel}
        </span>
        {readOnly ? null : (
          <button
            type="button"
            onClick={handleToggleFlag}
            aria-pressed={flagged}
            aria-label={flagLabel}
            title={flagLabel}
            className="flex size-8 items-center justify-center rounded-lg transition-colors duration-200 hover:bg-pb-surface-3"
          >
            <svg
              key={flagPulseKey}
              viewBox="0 0 24 24"
              className={`size-[18px] ${flagged ? 'motion-safe:animate-[flag-pulse_260ms_ease-out]' : ''}`}
              fill={flagged ? 'var(--pb-red-600)' : 'none'}
              stroke="var(--pb-red-600)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 21V4" />
              <path d="M5 4h11l-2 4 2 4H5" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
