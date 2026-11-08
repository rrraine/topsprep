'use client';

import { ChevronDownIcon } from '../icons/ChevronDownIcon';

export interface PbSelectOption {
  value: string;
  label: string;
}

export interface PbSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: PbSelectOption[];
  'aria-label'?: string;
  /** 48px (question-type filter, Standards §6.16) or 38px (sort select, §6.18). */
  size?: 48 | 38;
  className?: string;
}

/**
 * @description Pill `<select>` with native appearance removed and a custom chevron (Standards
 * §6.16). Kept as a real `<select>` (not a popover) so it stays natively keyboard- and
 * screen-reader-accessible without reimplementing listbox semantics.
 * @param props - Controlled value/onChange, the option list, and a size variant.
 */
export function PbSelect({
  value,
  onChange,
  options,
  size = 48,
  className = '',
  ...rest
}: PbSelectProps): React.JSX.Element {
  const height = size === 48 ? 'h-12' : 'h-[38px]';
  return (
    <div className={`relative ${className}`}>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-label={rest['aria-label']}
        className={`${height} appearance-none rounded-full border border-pb-border bg-pb-surface py-0 pr-11 pl-5 text-[13px] font-semibold text-pb-ink transition-colors duration-200 hover:border-pb-ink focus:border-pb-ink`}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDownIcon className="pointer-events-none absolute top-1/2 right-4 size-3 -translate-y-1/2 text-pb-muted" />
    </div>
  );
}
