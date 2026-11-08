'use client';

export type PbButtonVariant =
  'primary' | 'cta' | 'secondary' | 'green' | 'danger' | 'ghost' | 'danger-ghost';
export type PbButtonSize = 'lg' | 'md' | 'sm' | 'xs';

export interface PbButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: PbButtonVariant;
  size?: PbButtonSize;
  /** Sets `aria-busy` and swaps the label area for the spinner (Standards §6.1 "Busy state"). */
  busy?: boolean;
  iconLeft?: React.ReactNode;
  iconRight?: React.ReactNode;
  fullWidth?: boolean;
}

const VARIANT_CLASSES: Record<PbButtonVariant, string> = {
  primary:
    'bg-pb-ink text-pb-surface border-[1.5px] border-pb-ink hover:bg-pb-ink-hover hover:border-pb-ink-hover',
  /** Same as `primary` in light mode; sage in dark mode. Used for the auth screen's submit. */
  cta: 'bg-pb-cta text-pb-cta-ink border-[1.5px] border-pb-cta hover:bg-pb-cta-hover hover:border-pb-cta-hover',
  secondary: 'bg-pb-surface text-pb-ink border-[1.5px] border-pb-ink hover:bg-pb-surface-3',
  /** green-700 in light mode; one shade darker than the dark-mode green-700 sage in dark mode. */
  green:
    'bg-pb-action text-pb-surface border-[1.5px] border-pb-action hover:bg-pb-action-hover hover:border-pb-action-hover',
  danger:
    'bg-pb-red-600 text-pb-surface border-[1.5px] border-pb-red-600 hover:bg-pb-red-700 hover:border-pb-red-700',
  ghost: 'bg-transparent text-pb-ink border border-transparent hover:bg-pb-surface-3',
  'danger-ghost': 'bg-transparent text-pb-red-600 border border-transparent hover:bg-pb-red-50',
};

const SIZE_CLASSES: Record<PbButtonSize, string> = {
  lg: 'h-12 px-[22px] text-[14px] font-semibold',
  md: 'h-[42px] px-[18px] text-[13px] font-bold',
  sm: 'h-9 px-4 text-[12px] font-semibold',
  xs: 'h-[34px] px-4 text-[12px] font-semibold',
};

/** Sizes below the 44px minimum hit area need the absolutely-positioned extender (Standards §6.1). */
const NEEDS_HIT_AREA_EXTENDER: Record<PbButtonSize, boolean> = {
  lg: false,
  md: false,
  sm: true,
  xs: true,
};

/**
 * @description Pebble's single button primitive (docs/UI Design Standards.md §6.1). Every variant
 * and size from the standards is a class table here, not a per-call style — callers pick
 * `variant`/`size` and never pass hex. Disabled styling/opacity comes from the global
 * `button:disabled` rule in `pebble.css`, not from this component, so it's never set twice.
 * @param props - Standard button attributes plus `variant`, `size`, `busy`, and icon slots.
 */
export function PbButton({
  variant = 'primary',
  size = 'md',
  busy = false,
  iconLeft,
  iconRight,
  fullWidth = false,
  className = '',
  children,
  disabled,
  ...rest
}: PbButtonProps): React.JSX.Element {
  return (
    <button
      type="button"
      aria-busy={busy || undefined}
      disabled={disabled || busy}
      className={`relative inline-flex items-center justify-center gap-2 rounded-full font-sans transition-[background,border-color] duration-200 ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...rest}
    >
      {NEEDS_HIT_AREA_EXTENDER[size] ? (
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 h-[max(100%,44px)] w-[max(100%,44px)] -translate-x-1/2 -translate-y-1/2"
        />
      ) : null}
      {busy ? (
        <span
          aria-hidden="true"
          className="pb-spinner size-4 rounded-full border-2 border-current border-t-transparent"
        />
      ) : (
        <>
          {iconLeft}
          {children}
          {iconRight}
        </>
      )}
    </button>
  );
}
