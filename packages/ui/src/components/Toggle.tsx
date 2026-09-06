export interface ToggleProps {
  checked: boolean;
  onChange: () => void;
  label: string;
  disabled?: boolean;
}

/**
 * @description Custom-styled pill switch: gold track with the thumb on the right when on, gray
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
      className={`relative inline-flex h-[22px] w-10 shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-[#f5b731]' : 'bg-[#e5e7eb]'
      } ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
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
        className={`pointer-events-none absolute top-0.5 size-4 rounded-full bg-white shadow transition-transform peer-focus-visible:ring-2 peer-focus-visible:ring-[#f5b731]/50 peer-focus-visible:ring-offset-1 ${
          checked ? 'translate-x-[22px]' : 'translate-x-0.5'
        }`}
      />
    </label>
  );
}
