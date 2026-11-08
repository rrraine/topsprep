'use client';

/**
 * Shared option-control states for multi-select/toggle choice groups (Standards §6.17):
 * unselected → `surface`/`border`, hover `surface-2` + ink border; selected → ink fill,
 * `surface` text, hover `ink-hover`; disabled → `faint` text, `not-allowed`, no hover. This is
 * one of Standards §6.8's documented exceptions to "one ink-filled primary action per screen" —
 * selections in a setup form (Practice setup chips/cells, Onboarding's radio cards) are choices
 * the user commits to, not calls to action.
 */
function choiceStateClasses(selected: boolean, disabled: boolean): string {
  if (disabled) return 'cursor-not-allowed border-pb-border bg-pb-surface text-pb-faint';
  if (selected)
    return 'border-pb-ink bg-pb-ink text-pb-surface hover:bg-pb-ink-hover hover:border-pb-ink-hover';
  return 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2';
}

export interface PbChoiceChipProps {
  selected: boolean;
  disabled?: boolean;
  onClick?: () => void;
  'aria-pressed'?: boolean;
  children: React.ReactNode;
  className?: string;
}

/**
 * @description 44px pill chip for a multi-select or toggle choice group (Standards §6.17) —
 * Practice setup's Subtopics/Question type groups, Onboarding's focus-area chips, and similar
 * "commit to a choice" controls elsewhere.
 * @param props - Selected/disabled state, click handler, and the chip's content.
 */
export function PbChoiceChip({
  selected,
  disabled = false,
  onClick,
  children,
  className = '',
  ...rest
}: PbChoiceChipProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={rest['aria-pressed'] ?? selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold transition-[background,border-color] duration-200 ${choiceStateClasses(selected, disabled)} ${className}`}
    >
      {children}
    </button>
  );
}

export interface PbChoiceGridCellProps {
  selected: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
  className?: string;
}

/**
 * @description 48px grid cell for a choice grid (Standards §6.17) — Practice setup's Number of
 * questions/Time limit grids.
 * @param props - Selected/disabled state, click handler, and the cell's content.
 */
export function PbChoiceGridCell({
  selected,
  disabled = false,
  onClick,
  children,
  className = '',
}: PbChoiceGridCellProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-12 items-center justify-center rounded-xl border text-[14px] font-semibold tabular-nums transition-[background,border-color] duration-200 ${choiceStateClasses(selected, disabled)} ${className}`}
    >
      {children}
    </button>
  );
}

export interface PbRadioCardProps {
  selected: boolean;
  disabled?: boolean;
  onClick?: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  /** Extra content after the title/description (a chip, a tile, …) — rendered inside the same
   * clickable card, to the right of the radio circle and text block. */
  trailing?: React.ReactNode;
  /** Content before the radio circle, e.g. a date or level number tile. */
  leading?: React.ReactNode;
  className?: string;
}

/**
 * @description Radio-style choice card (Standards §6.17/Onboarding): a filled 8px dot in an 18px
 * circle when selected, ink border and `surface-2` background; unselected keeps the ordinary
 * card look. Used for single-select groups presented as cards rather than chips — exam round,
 * target level, and Practice setup's check-answers group.
 * @param props - Selected/disabled state, click handler, title/description, and optional
 * leading/trailing slots.
 */
export function PbRadioCard({
  selected,
  disabled = false,
  onClick,
  title,
  description,
  trailing,
  leading,
  className = '',
}: PbRadioCardProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex items-center gap-3.5 rounded-2xl border p-4 text-left transition-[background,border-color] duration-200 ${
        disabled
          ? 'cursor-not-allowed border-pb-border bg-pb-surface opacity-50'
          : selected
            ? 'border-pb-ink bg-pb-surface-2'
            : 'border-pb-border bg-pb-surface hover:border-pb-ink hover:bg-pb-surface-2'
      } ${className}`}
    >
      {leading}
      <span
        aria-hidden="true"
        className={`flex size-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? 'border-pb-ink' : 'border-pb-border-strong'
        }`}
      >
        {selected ? <span className="size-2 rounded-full bg-pb-ink" /> : null}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-bold text-pb-ink">{title}</span>
        {description ? (
          <span className="mt-0.5 block text-[12px] leading-relaxed text-pb-muted">
            {description}
          </span>
        ) : null}
      </span>
      {trailing}
    </button>
  );
}
