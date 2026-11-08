'use client';

export type PbIconButtonSize = 48 | 44 | 36 | 32 | 30;
export type PbIconButtonVariant = 'round' | 'toolbar' | 'round-action' | 'round-action-outline';

export interface PbIconButtonProps extends Omit<
  React.ButtonHTMLAttributes<HTMLButtonElement>,
  'aria-label'
> {
  /** MUST be provided — Standards §6.1: icon-only buttons must have both `aria-label` and `title`. */
  'aria-label': string;
  size?: PbIconButtonSize;
  variant?: PbIconButtonVariant;
  active?: boolean;
  children: React.ReactNode;
}

const VARIANT_CLASSES: Record<PbIconButtonVariant, string> = {
  round:
    'rounded-full border border-pb-border-strong bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2',
  toolbar: 'rounded-xl border border-pb-border bg-pb-surface text-pb-ink hover:bg-pb-surface-3',
  'round-action':
    'rounded-full border border-pb-action bg-pb-action text-pb-surface hover:border-pb-action-hover hover:bg-pb-action-hover',
  /** Ghost version of `round-action` — same green accent, no solid fill, for secondary/nested
   *  practice triggers that sit alongside a primary solid-green action (Standards §6.16 v4.2). */
  'round-action-outline':
    'rounded-full border border-pb-action bg-transparent text-pb-action hover:bg-pb-action hover:text-pb-surface',
};

const ACTIVE_CLASSES = 'bg-pb-surface-3 border-pb-ink';

/**
 * @description Icon-only round/toolbar button (Standards §6.1). Sizes under 44px automatically
 * get the hit-area extender so the visible control can stay small while the tap target doesn't.
 * @param props - `aria-label` (required), optional `title` (defaults to the label), `size`,
 * `variant`, `active` state, and the icon as children.
 */
export function PbIconButton({
  size = 44,
  variant = 'round',
  active = false,
  className = '',
  title,
  children,
  ...rest
}: PbIconButtonProps): React.JSX.Element {
  const needsExtender = size < 44;
  return (
    <button
      type="button"
      title={title ?? rest['aria-label']}
      className={`relative flex shrink-0 items-center justify-center transition-[background,border-color] duration-200 ${VARIANT_CLASSES[variant]} ${active ? ACTIVE_CLASSES : ''} ${className}`}
      style={{ width: size, height: size }}
      {...rest}
    >
      {needsExtender ? (
        <span
          aria-hidden="true"
          className="absolute top-1/2 left-1/2 h-[max(100%,44px)] w-[max(100%,44px)] -translate-x-1/2 -translate-y-1/2"
        />
      ) : null}
      {children}
    </button>
  );
}
