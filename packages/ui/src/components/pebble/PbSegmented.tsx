'use client';

export interface PbSegmentedOption {
  id: string;
  label: string;
  /** Rendered as a muted 11px/700 count next to the label when provided (Standards §6.18). */
  count?: number;
  disabled?: boolean;
}

export interface PbSegmentedProps {
  options: PbSegmentedOption[];
  activeId: string;
  onChange: (id: string) => void;
  'aria-label': string;
  className?: string;
}

/**
 * @description Segmented toggle (Standards §6.9) for re-ordering/filtering the same list (sort
 * direction, the results filter). Bordered pill track, active option gets a `surface-3` fill —
 * never an ink fill (that's reserved for the setup-page selection exception, §6.8). Options with
 * `count === 0` are disabled.
 * @param props - Options (with optional counts), active id, change handler, and `aria-label`.
 */
export function PbSegmented({
  options,
  activeId,
  onChange,
  className = '',
  ...rest
}: PbSegmentedProps): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={rest['aria-label']}
      className={`inline-flex gap-0.5 rounded-full border border-pb-border p-[3px] ${className}`}
    >
      {options.map((option) => {
        const active = option.id === activeId;
        const isDisabled = option.disabled || option.count === 0;
        return (
          <button
            key={option.id}
            type="button"
            aria-pressed={active}
            disabled={isDisabled}
            onClick={() => onChange(option.id)}
            className={`flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] transition-colors duration-200 ${
              active
                ? 'bg-pb-surface-3 font-bold text-pb-ink'
                : 'font-semibold text-pb-muted hover:bg-pb-surface-2'
            } ${isDisabled ? 'text-pb-faint' : ''}`}
          >
            {option.label}
            {option.count !== undefined ? (
              <span className="text-[11px] font-bold text-pb-muted">{option.count}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
