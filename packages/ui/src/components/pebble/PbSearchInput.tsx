'use client';

import { SearchIcon } from '../icons/SearchIcon';
import { XIcon } from '../icons/XIcon';

export interface PbSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  'aria-label'?: string;
  className?: string;
}

/**
 * @description Search pill with a leading search icon, a clear (×) button that only renders
 * once there's text, and Esc-to-clear (Standards §6.16). Used by the Library's search row.
 * @param props - Controlled value/onChange, placeholder copy, and an optional aria-label.
 */
export function PbSearchInput({
  value,
  onChange,
  placeholder,
  className = '',
  ...rest
}: PbSearchInputProps): React.JSX.Element {
  return (
    <div className={`relative flex-1 ${className}`} style={{ flexBasis: 320 }}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-[18px] size-[18px] -translate-y-1/2 text-pb-muted" />
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && value) {
            event.preventDefault();
            onChange('');
          }
        }}
        placeholder={placeholder}
        aria-label={rest['aria-label'] ?? placeholder}
        className="h-12 w-full rounded-full border border-pb-border bg-pb-surface py-0 pr-12 pl-[46px] text-[13px] text-pb-ink transition-colors duration-200 placeholder:text-pb-faint focus:border-pb-ink"
      />
      {value ? (
        <button
          type="button"
          aria-label="Clear search"
          title="Clear search"
          onClick={() => onChange('')}
          className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3"
        >
          <XIcon className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
