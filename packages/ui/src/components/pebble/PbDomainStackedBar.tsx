'use client';

import { useState } from 'react';

export interface PbDomainStackedBarSegment {
  /** e.g. "M1" — also used as the stable key for selection. */
  code: string;
  /** e.g. "Software Dev". */
  label: string;
  minutes: number;
  /** A `var(--pb-domain-*)` color, e.g. `var(--pb-domain-sw)` (Standards' domain chart palette). */
  colorVar: string;
}

export interface PbDomainStackedBarProps {
  segments: PbDomainStackedBarSegment[];
  className?: string;
}

/**
 * @description "This week's focus" stacked bar (Standards §S5): a single rounded bar split by
 * time-per-domain, plus a legend list below it. Selecting a domain — in the bar or the legend —
 * highlights that segment and dims the rest; selecting it again clears the highlight. Built new
 * since no shared stacked-bar primitive existed yet (checked `pebble/`, `progress/`, `dashboard/`).
 * @param props - The domain segments to render, each with its own `--pb-domain-*` color.
 */
export function PbDomainStackedBar({
  segments,
  className = '',
}: PbDomainStackedBarProps): React.JSX.Element {
  const [selectedCode, setSelectedCode] = useState<string | null>(null);
  const totalMinutes = segments.reduce((sum, segment) => sum + segment.minutes, 0);

  function toggle(code: string): void {
    setSelectedCode((current) => (current === code ? null : code));
  }

  return (
    <div className={className}>
      <div className="flex h-3 w-full gap-[2px] overflow-hidden rounded-full">
        {segments.map((segment) => {
          const widthPercent = totalMinutes > 0 ? (segment.minutes / totalMinutes) * 100 : 0;
          const isDimmed = selectedCode !== null && selectedCode !== segment.code;
          return (
            <button
              key={segment.code}
              type="button"
              aria-label={`${segment.label}, ${segment.minutes} minutes`}
              aria-pressed={selectedCode === segment.code}
              onClick={() => toggle(segment.code)}
              style={{ width: `${widthPercent}%`, backgroundColor: segment.colorVar }}
              className={`h-full transition-opacity duration-200 ${isDimmed ? 'opacity-30' : 'opacity-100'}`}
            />
          );
        })}
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
        {segments.map((segment) => {
          const isDimmed = selectedCode !== null && selectedCode !== segment.code;
          return (
            <li key={segment.code}>
              <button
                type="button"
                aria-pressed={selectedCode === segment.code}
                onClick={() => toggle(segment.code)}
                className={`flex items-center gap-1.5 text-[11px] transition-opacity duration-200 ${
                  isDimmed ? 'opacity-40' : 'opacity-100'
                } ${selectedCode === segment.code ? 'font-bold text-pb-ink' : 'text-pb-muted'}`}
              >
                <span
                  aria-hidden="true"
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: segment.colorVar }}
                />
                {segment.label} · {segment.minutes}m
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
