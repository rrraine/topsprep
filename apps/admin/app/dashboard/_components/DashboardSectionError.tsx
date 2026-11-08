import { PB_BUTTON_BASE, PB_BUTTON_SIZE, PB_BUTTON_VARIANT } from '@topsprep/ui';

export interface DashboardSectionErrorProps {
  /** What failed to load, e.g. "student strengths and weaknesses". */
  what: string;
  onRetry: () => void;
  minHeight?: number;
}

/**
 * @description Fallback for a dashboard section whose data couldn't be fetched: says what's
 * missing and offers "Try again". Distinct from the empty state, which means "loaded, nothing yet".
 * @param props - The section's name, the retry handler, and a minimum height to hold the layout.
 */
export function DashboardSectionError({
  what,
  onRetry,
  minHeight = 160,
}: DashboardSectionErrorProps): React.JSX.Element {
  return (
    <div
      role="alert"
      className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-pb-red-300 bg-pb-surface px-4 py-7 text-center"
      style={{ minHeight }}
    >
      <p className="text-sm font-bold text-pb-ink">Couldn&apos;t load {what}</p>
      <p className="max-w-[300px] text-xs leading-relaxed text-pb-muted text-pretty">
        Check your connection or try again in a moment.
      </p>
      <button
        type="button"
        onClick={onRetry}
        className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.sm} ${PB_BUTTON_VARIANT.secondary} mt-1`}
      >
        Try again
      </button>
    </div>
  );
}
