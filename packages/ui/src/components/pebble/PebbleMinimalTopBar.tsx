import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';
import { XIcon } from '../icons/XIcon';

export interface PebbleMinimalTopBarProps {
  /** e.g. "Zen Mode", "Mock Exam", "Zen Mode · Read-only". */
  label: string;
  className?: string;
  /** Shows an X button at the right edge when given, e.g. to leave a results screen. */
  onClose?: () => void;
  /** The X button's accessible name, e.g. "Back to roadmap". */
  closeLabel?: string;
}

/**
 * @description The minimal full-screen header used by every "no app shell" screen (Standards
 * §4.2: "full-screen modes — exam, Zen, auth — use their own layouts"):
 * `screenshots/36-results-hero.jpg`/`40-readonly-question.jpg`. Just the bare brand mark, a bold
 * label, and a bottom border — no sidebar, no bell, no profile menu — plus an optional X button
 * on the right. Swaps in for `PebbleStudentShell` on the Results pages and (eventually) the
 * Zen/Mock Exam test interfaces themselves.
 */
export function PebbleMinimalTopBar({
  label,
  className = '',
  onClose,
  closeLabel = 'Close',
}: PebbleMinimalTopBarProps): React.JSX.Element {
  return (
    <div
      className={`flex h-14 w-full shrink-0 items-center gap-2 border-b border-pb-border bg-pb-surface px-6 ${className}`}
    >
      <PebbleMarkIcon className="size-[22px] text-pb-ink" />
      <p className="text-[15px] font-bold text-pb-ink">{label}</p>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          title={closeLabel}
          className="-mr-2 ml-auto flex size-11 items-center justify-center rounded-full text-pb-muted transition-colors duration-200 hover:bg-pb-surface-3 hover:text-pb-ink"
        >
          <XIcon className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
