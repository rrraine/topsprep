export interface PebbleSwitchProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}

/**
 * @description Pebble toggle (Standards §6.1): a `<button role="switch">` with a 44×26 track,
 * bright green when on and `surface-3` when off, keeping a 44px hit area.
 * @param props - State, change handler, accessible label, and disabled state.
 */
export function PebbleSwitch({
  checked,
  onChange,
  label,
  disabled = false,
}: PebbleSwitchProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      disabled={disabled}
      className={`pb-hit relative h-[26px] w-11 shrink-0 cursor-pointer rounded-full transition-[background-color] duration-200 disabled:pointer-events-none disabled:opacity-40 ${
        checked ? 'bg-pb-domain-sw' : 'bg-pb-surface-3'
      }`}
    >
      <span
        aria-hidden="true"
        className={`absolute top-[3px] size-5 rounded-full border border-pb-border-strong bg-pb-surface transition-[left] duration-150 ease-out ${
          checked ? 'left-[21px]' : 'left-[3px]'
        }`}
      />
    </button>
  );
}
