export interface PbErrorStateProps {
  title?: string;
  body?: string;
  /** Shows a "Try again" `PbButton` (secondary, sm) when provided. */
  onRetry?: () => void;
  retryLabel?: string;
  /** Fixed height so the error state fills the space the live content would otherwise take. */
  minHeight?: number;
  className?: string;
}

/**
 * @description Pebble's network/server error state — same dashed-box shape as `PbEmptyState`
 * (Standards §5.1) but on the `pb-red` tones and announced via `role="alert"`, since this means a
 * request actually failed rather than "nothing here yet". Loading/error states aren't in the
 * handoff spec (see `docs/design_handoff_pebble_full/README.md` "Open items"), so this is the
 * one pattern every screen's failed-fetch branch should reuse instead of writing its own message.
 * @param props - Title/body copy and an optional retry action.
 */
export function PbErrorState({
  title = "Couldn't load this",
  body = 'Something went wrong reaching the server. Please try again.',
  onRetry,
  retryLabel = 'Try again',
  minHeight,
  className = '',
}: PbErrorStateProps): React.JSX.Element {
  return (
    <div
      role="alert"
      className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-pb-red-300 bg-pb-red-50 px-6 py-10 text-center ${className}`}
      style={minHeight ? { minHeight } : undefined}
    >
      <p className="text-[13px] font-bold text-pb-red-700">{title}</p>
      {body ? <p className="max-w-[320px] text-[12px] text-pb-red-700">{body}</p> : null}
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex h-9 items-center justify-center rounded-full border border-pb-red-300 bg-transparent px-4 text-[12px] font-semibold text-pb-red-700 transition-colors duration-200 hover:bg-pb-red-50"
        >
          {retryLabel}
        </button>
      ) : null}
    </div>
  );
}
