'use client';

export interface PbToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  'aria-label': string;
  disabled?: boolean;
  className?: string;
}

/**
 * @description Pill toggle switch (Standards §6.1: "Toggles MUST be `<button role="switch"
 * aria-checked aria-label>`"). On = ink track with the thumb at the end; off = a bordered
 * `surface-3` track. Used for Account → Dark mode and other on/off settings.
 * @param props - `checked`/`onChange`, a required `aria-label`, and optional `disabled`.
 */
export function PbToggle({
  checked,
  onChange,
  disabled = false,
  className = '',
  ...rest
}: PbToggleProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={rest['aria-label']}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors duration-200 ${
        checked ? 'border-pb-ink bg-pb-ink' : 'border-pb-border-strong bg-pb-surface-3'
      } ${className}`}
    >
      <span
        className={`inline-block size-[18px] rounded-full bg-pb-surface shadow-none transition-transform duration-200 ${
          checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}
