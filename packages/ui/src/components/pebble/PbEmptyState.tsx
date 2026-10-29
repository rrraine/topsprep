export interface PbEmptyStateProps {
  title: string;
  body?: string;
  /** The single CTA (Standards §5.1 — one action, never more). Render a `PbButton` here. */
  action?: React.ReactNode;
  /** Fixed height so the empty state fills the space the live content would otherwise take. */
  minHeight?: number;
  className?: string;
}

/**
 * @description Pebble empty state (Standards §5.1): a dashed `border-strong` box, a bold title, a
 * muted body line, and at most one CTA. Used by every "new user"/"nothing here yet" state across
 * the app (Dashboard cards, Library's no-matches state, Review's empty Recent sessions, …) instead
 * of each screen writing its own dashed box.
 * @param props - Title, optional body copy, an optional single action, and layout sizing.
 */
export function PbEmptyState({
  title,
  body,
  action,
  minHeight,
  className = '',
}: PbEmptyStateProps): React.JSX.Element {
  return (
    <div
      className={`flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-pb-border-strong px-6 py-10 text-center ${className}`}
      style={minHeight ? { minHeight } : undefined}
    >
      <p className="text-[13px] font-bold text-pb-ink">{title}</p>
      {body ? <p className="max-w-[320px] text-[12px] text-pb-muted">{body}</p> : null}
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}
