'use client';

/**
 * Shared option-control states for the five setup groups (Standards §6.17):
 * unselected → `surface`/`border`, hover `surface-2` + ink border; selected → ink fill,
 * `surface` text, hover `ink-hover`; disabled → `faint` text, `not-allowed`, no hover. This is
 * the setup page's one documented exception to §6.8 (ink fills are normally reserved for a
 * single primary action) — selections here are choices the user commits to.
 */
function stateClasses(selected: boolean, disabled: boolean): string {
  if (disabled) return 'cursor-not-allowed border-pb-border bg-pb-surface text-pb-faint';
  if (selected)
    return 'border-pb-ink bg-pb-ink text-pb-surface hover:bg-pb-ink-hover hover:border-pb-ink-hover';
  return 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2';
}

export interface SetupChipProps {
  selected: boolean;
  disabled?: boolean;
  onClick?: () => void;
  'aria-pressed'?: boolean;
  children: React.ReactNode;
}

/** 44px pill chip — Subtopics (§6.17 group 1) and Question type (group 2). */
export function SetupChip({
  selected,
  disabled = false,
  onClick,
  children,
  ...rest
}: SetupChipProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={rest['aria-pressed'] ?? selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-11 items-center gap-1.5 rounded-full border px-4 text-[13px] font-semibold transition-[background,border-color] duration-200 ${stateClasses(selected, disabled)}`}
    >
      {children}
    </button>
  );
}

export interface SetupCellProps {
  selected: boolean;
  disabled?: boolean;
  onClick?: () => void;
  children: React.ReactNode;
}

/** 48px grid cell — Number of questions and Time limit (§6.17 groups 3–4). */
export function SetupCell({
  selected,
  disabled = false,
  onClick,
  children,
}: SetupCellProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex h-12 items-center justify-center rounded-xl border text-[14px] font-semibold tabular-nums transition-[background,border-color] duration-200 ${stateClasses(selected, disabled)}`}
    >
      {children}
    </button>
  );
}
