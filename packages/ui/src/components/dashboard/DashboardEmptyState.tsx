export interface DashboardEmptyStateProps {
  message: string;
  /** Fixed height so the empty state fills the space a chart/list would otherwise take. */
  minHeight?: number;
}

/**
 * @description Fallback shown inside a dashboard card/section when its data array comes back
 * empty — either because the backend has nothing to report yet, or because the overview request
 * failed and `useAdminDashboardOverview` degraded to an all-empty payload.
 * @param props - The message to show and an optional minimum height to match the live content.
 */
export function DashboardEmptyState({
  message,
  minHeight = 160,
}: DashboardEmptyStateProps): React.JSX.Element {
  return (
    <div
      className="flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#e5e7eb] text-center"
      style={{ minHeight }}
    >
      <p className="text-xs text-[#99a1af]">{message}</p>
    </div>
  );
}
