'use client';

import { PlayIcon } from '../icons/PlayIcon';

export interface PbSectionRowProps {
  /** e.g. "M3" — shown above the section number in `green-700`. */
  domainCode: string;
  /** e.g. "3.5" — the number tile's main line. */
  sectionNumber: string;
  title: string;
  /** e.g. "M3 Systems & Security · up to +30 pts" — single line, ellipsis. */
  subline: string;
  /** e.g. "Not started", "20% mastery", "Completed" — rendered as a `surface-3` chip. */
  statusLabel?: string;
  onClick?: () => void;
  className?: string;
}

/**
 * @description Section row (Standards §6.12) — Study Plan lessons, Biggest gain, and the
 * Knowledge Map selection all use this shape: a 48px number tile, a title/subline block, a
 * status chip, and a play button. The whole row is the click target (clickable-card rule); the
 * play circle is purely decorative (`aria-hidden`) so it never double-fires the row's handler.
 * Lessons are only ever marked done by finishing their session, never by this row.
 * @param props - Domain code/section number for the tile, title/subline, optional status chip,
 * and the row's click handler.
 */
export function PbSectionRow({
  domainCode,
  sectionNumber,
  title,
  subline,
  statusLabel,
  onClick,
  className = '',
}: PbSectionRowProps): React.JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-3.5 rounded-2xl border border-pb-border bg-pb-surface p-3.5 text-left transition-[background,border-color] duration-200 hover:border-pb-ink hover:bg-pb-surface-2 ${className}`}
    >
      <span className="flex size-12 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl border border-pb-border">
        <span className="text-[10px] font-bold text-pb-green-700">{domainCode}</span>
        <span className="text-[15px] font-bold text-pb-ink">{sectionNumber}</span>
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-bold text-pb-ink">{title}</span>
        <span className="block truncate text-[12px] text-pb-muted">{subline}</span>
      </span>

      {statusLabel ? (
        <span className="shrink-0 rounded-full bg-pb-surface-3 px-2.5 py-1 text-[11px] font-semibold text-pb-ink">
          {statusLabel}
        </span>
      ) : null}

      <span
        aria-hidden="true"
        className="flex size-9 shrink-0 items-center justify-center rounded-full bg-pb-ink text-pb-surface"
      >
        <PlayIcon className="size-3.5" />
      </span>
    </button>
  );
}
