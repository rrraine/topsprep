export interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}

/**
 * @description Custom-styled pill switch: bright green track (Pebble toggle) with the thumb on the right when on, gray
 * track with the thumb on the left when off. Wraps a visually-hidden native `<input>` so keyboard
 * navigation, focus rings, and screen readers work as they would for any checkbox — `label` is
 * exposed via `aria-label` since the switch renders no visible text of its own.
 * @param props - Checked state, change handler, an accessible label, and an optional disabled state.
 */
export function Toggle({
  checked,
  onChange,
  label,
  disabled = false,
}: ToggleProps): React.JSX.Element {
  return (
    <label
      className={`relative inline-flex h-[26px] w-11 shrink-0 items-center rounded-full transition-[background-color] duration-200 ${
        checked ? 'bg-pb-domain-sw' : 'bg-pb-surface-3'
      } ${disabled ? 'pointer-events-none opacity-40' : 'cursor-pointer'}`}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        aria-label={label}
        className="peer sr-only"
      />
      <span
        className={`pointer-events-none absolute top-[3px] size-5 rounded-full border border-pb-border-strong bg-pb-surface transition-transform duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-pb-ink peer-focus-visible:ring-offset-1 ${
          checked ? 'translate-x-[21px]' : 'translate-x-[3px]'
        }`}
      />
    </label>
  );
}
