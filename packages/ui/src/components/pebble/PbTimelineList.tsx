'use client';

import { ChevronDownIcon } from '../icons/ChevronDownIcon';

export interface PbTimelineEntry {
  id: string;
  /** e.g. "Oct 25" — 12px/700, right-aligned date column. */
  dateLabel: string;
  /** e.g. "2:14 PM" — shown under `dateLabel`, muted. */
  timeLabel?: string;
  title: string;
  /** A small chip next to the title, e.g. a mode chip ("Zen", "Mock"). */
  chip?: React.ReactNode;
  /** e.g. "M2 Data Management" or "All domains · est. 612". */
  meta: string;
  /** e.g. "9/12", a change value, or a "Latest"/"First attempt" label. */
  result?: React.ReactNode;
  /** Marks the actually-newest entry's dot `green-500` regardless of display order — set this
   * explicitly rather than relying on list position, since a caller may render oldest-first. Only
   * one entry in a given list should set this. */
  isNewest?: boolean;
  onClick?: () => void;
}

export interface PbTimelineListProps {
  entries: PbTimelineEntry[];
  'aria-label': string;
  className?: string;
}

/**
 * @description Timeline list (Standards §6.11) — Recent sessions and Mock Exam scores share this
 * layout: an 84px date column, a 24px rail with a dot per row (the newest entry's dot is
 * `green-500`, the rest `border-strong`), and a card per entry. The rail only spans the visible
 * page — it's drawn from the first to the last entry actually passed in, so callers paginate by
 * slicing `entries` before rendering, not by hiding rows with CSS.
 * @param props - The page of entries to render (newest first or oldest first, caller's choice)
 * and a required `aria-label`.
 */
export function PbTimelineList({
  entries,
  className = '',
  ...rest
}: PbTimelineListProps): React.JSX.Element {
  // Defaults to "first entry is newest" (the common case: callers pass newest-first), but a
  // caller showing a reversed/oldest-first order should mark the real newest entry explicitly.
  const hasExplicitNewest = entries.some((entry) => entry.isNewest);

  return (
    <ul aria-label={rest['aria-label']} className={`flex flex-col ${className}`}>
      {entries.map((entry, index) => {
        const isNewestDot = hasExplicitNewest ? entry.isNewest : index === 0;
        return (
          <li key={entry.id} className="flex gap-0">
            <div className="flex w-[84px] shrink-0 flex-col items-end pt-3 pr-3 text-right">
              <span className="text-[12px] font-bold text-pb-ink">{entry.dateLabel}</span>
              {entry.timeLabel ? (
                <span className="text-[11px] text-pb-muted">{entry.timeLabel}</span>
              ) : null}
            </div>

            <div className="flex w-6 shrink-0 flex-col items-center">
              <span
                aria-hidden="true"
                className={`h-[18px] w-px shrink-0 ${index > 0 ? 'bg-pb-border-strong' : ''}`}
              />
              <span
                aria-hidden="true"
                className={`size-3.5 shrink-0 rounded-full border-[1.5px] ${
                  isNewestDot
                    ? 'border-pb-green-500 bg-pb-green-500'
                    : 'border-pb-border-strong bg-pb-surface'
                }`}
              />
              <span
                aria-hidden="true"
                className={`w-px flex-1 ${index < entries.length - 1 ? 'bg-pb-border-strong' : ''}`}
              />
            </div>

            <div className="min-w-0 flex-1 py-2 pl-3">
              <button
                type="button"
                onClick={entry.onClick}
                className="flex w-full items-center gap-3 rounded-2xl border border-pb-border bg-pb-surface px-3.5 py-3 text-left transition-[background,border-color] duration-200 hover:border-pb-ink hover:bg-pb-surface-2"
              >
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[13px] font-bold text-pb-ink">
                      {entry.title}
                    </span>
                    {entry.chip}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-pb-muted">
                    {entry.meta}
                  </span>
                </span>
                {entry.result ? (
                  <span className="shrink-0 text-[13px] font-semibold text-pb-ink">
                    {entry.result}
                  </span>
                ) : null}
                <ChevronDownIcon className="size-3 shrink-0 -rotate-90 text-pb-faint" />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
