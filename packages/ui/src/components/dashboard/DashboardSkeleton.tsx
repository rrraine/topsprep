export interface DashboardSkeletonProps {
  minHeight?: number;
}

/**
 * @description Pulsing placeholder shown inside a dashboard card/section while
 * `useAdminDashboardOverview` has an in-flight request.
 * @param props - Optional minimum height to match the live content it stands in for.
 */
export function DashboardSkeleton({ minHeight = 160 }: DashboardSkeletonProps): React.JSX.Element {
  return (
    <div
      className="w-full animate-pulse rounded-[22px] bg-pb-surface-3"
      style={{ minHeight }}
      aria-hidden="true"
    />
  );
}
