'use client';

export type PbCardTone = 'surface' | 'green';

export interface PbCardProps {
  tone?: PbCardTone;
  /** Card radius in px — 20–24 per Standards §6.3/§4.4 depending on context. Default 22. */
  radius?: number;
  /** Makes the whole card a `role="button"` with hover/Enter+Space handling (Standards §6.3). */
  onClick?: () => void;
  'aria-label'?: string;
  disabled?: boolean;
  padding?: string;
  className?: string;
  children: React.ReactNode;
}

const TONE_RESTING: Record<PbCardTone, string> = {
  surface: 'bg-pb-surface border-pb-border',
  green: 'bg-pb-green-50 border-pb-green-200',
};

const TONE_HOVER: Record<PbCardTone, string> = {
  surface: 'hover:bg-pb-surface-2 hover:border-pb-ink',
  green: 'hover:bg-pb-green-100 hover:border-pb-ink',
};

/**
 * @description Surface/green card (Standards §6.3). Pass `onClick` + `aria-label` to make it a
 * clickable card: it becomes `role="button"`, gets the hover step and Enter/Space handling, and
 * a disabled clickable card drops to 0.5 opacity with pointer-events off and no hover change.
 * Cards never carry a shadow (Standards §5.2 — shadows are for floating layers only).
 * @param props - Tone, radius, optional click handler + label, disabled state, and children.
 */
export function PbCard({
  tone = 'surface',
  radius = 22,
  onClick,
  disabled = false,
  padding = '20px 22px',
  className = '',
  children,
  ...rest
}: PbCardProps): React.JSX.Element {
  const clickable = Boolean(onClick);

  const handleKeyDown = (event: React.KeyboardEvent): void => {
    if (!clickable || disabled) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick?.();
    }
  };

  return (
    <div
      role={clickable ? 'button' : undefined}
      tabIndex={clickable && !disabled ? 0 : undefined}
      aria-label={rest['aria-label']}
      aria-disabled={disabled || undefined}
      onClick={disabled ? undefined : onClick}
      onKeyDown={handleKeyDown}
      style={{ borderRadius: radius, padding }}
      className={`border transition-[background,border-color] duration-200 ${TONE_RESTING[tone]} ${
        clickable && !disabled ? `cursor-pointer ${TONE_HOVER[tone]}` : ''
      } ${disabled ? 'pointer-events-none opacity-50' : ''} ${className}`}
    >
      {children}
    </div>
  );
}
