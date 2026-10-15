import type { ReactNode } from 'react';

function Placeholder({
  className,
  dark = false,
}: Readonly<{ className: string; dark?: boolean }>): React.JSX.Element {
  return (
    <div
      className={`${dark ? 'dashboard-skeleton-shimmer-dark' : 'dashboard-skeleton-shimmer'} rounded-md ${className}`}
      aria-hidden="true"
    />
  );
}

function SkeletonCard({
  children,
  className = '',
}: Readonly<{ children: ReactNode; className?: string }>): React.JSX.Element {
  return (
    <div
      className={`min-w-0 rounded-xl border border-[#f3f4f6] bg-white p-5 ${className}`}
      aria-hidden="true"
    >
      {children}
    </div>
  );
}

function GoalCardSkeleton(): React.JSX.Element {
  return (
    <SkeletonCard className="flex min-h-[220px] flex-1 flex-col justify-between gap-6 !bg-navy">
      <div className="space-y-3">
        <Placeholder dark className="h-3 w-24" />
        <Placeholder dark className="h-6 w-3/4 max-w-[300px]" />
      </div>
      <div className="flex items-end justify-between gap-4">
        <div className="space-y-2">
          <Placeholder dark className="h-3 w-16" />
          <Placeholder dark className="h-5 w-28" />
          <Placeholder dark className="h-3 w-36" />
        </div>
        <div className="w-full max-w-[220px] space-y-2">
          <div className="flex justify-between">
            <Placeholder dark className="h-3 w-14" />
            <Placeholder dark className="h-3 w-10" />
          </div>
          <Placeholder dark className="h-2 w-full rounded-full" />
          <Placeholder dark className="ml-auto h-3 w-28" />
        </div>
      </div>
    </SkeletonCard>
  );
}

function MissionCardSkeleton(): React.JSX.Element {
  return (
    <SkeletonCard className="flex min-h-[220px] flex-1 flex-col justify-between gap-5">
      <div className="space-y-3">
        <Placeholder className="h-3 w-28" />
        <Placeholder className="h-5 w-36" />
      </div>
      <div className="space-y-2">
        <Placeholder className="h-3 w-full" />
        <Placeholder className="h-3 w-4/5" />
      </div>
      <div className="flex items-center justify-between gap-3">
        <Placeholder className="h-3 w-40" />
        <Placeholder className="h-4 w-24" />
      </div>
    </SkeletonCard>
  );
}

function ProgressCardSkeleton(): React.JSX.Element {
  return (
    <SkeletonCard>
      <Placeholder className="h-3 w-28" />
      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="space-y-2">
          <Placeholder className="h-7 w-16" />
          <Placeholder className="h-3 w-20" />
        </div>
        <div className="space-y-2">
          <Placeholder className="h-3 w-24" />
          <Placeholder className="ml-auto h-3 w-20" />
        </div>
      </div>
      <div className="mt-5 flex justify-between gap-2">
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={index} className="flex flex-col items-center gap-2">
            <Placeholder className="size-5 rounded-full" />
            <Placeholder className="h-2.5 w-5" />
          </div>
        ))}
      </div>
    </SkeletonCard>
  );
}

function ProfileCardSkeleton(): React.JSX.Element {
  return (
    <SkeletonCard className="min-h-[390px]">
      <Placeholder className="h-4 w-40" />
      <Placeholder className="mt-2 h-3 w-56" />
      <div className="mt-6 grid min-h-[285px] grid-cols-1 gap-4 sm:grid-cols-[1fr_180px]">
        <Placeholder className="h-full min-h-[220px] rounded-full" />
        <div className="flex flex-col justify-center gap-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="space-y-2">
              <Placeholder className="h-3 w-24" />
              <Placeholder className="h-2 w-full rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </SkeletonCard>
  );
}

export function StudentDashboardSkeleton(): React.JSX.Element {
  return (
    <div
      className="flex flex-col gap-4"
      role="status"
      aria-label="Loading dashboard"
      aria-busy="true"
    >
      <span className="sr-only">Loading dashboard</span>
      <div className="flex flex-col gap-4 lg:flex-row">
        <GoalCardSkeleton />
        <MissionCardSkeleton />
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
        <div className="flex flex-col gap-4">
          <ProgressCardSkeleton />
          <SkeletonCard className="min-h-[190px]">
            <Placeholder className="h-3 w-32" />
            <Placeholder className="mt-5 h-8 w-24" />
            <Placeholder className="mt-3 h-3 w-40" />
          </SkeletonCard>
          <SkeletonCard className="min-h-[180px]">
            <Placeholder className="h-3 w-28" />
            <Placeholder className="mt-5 h-7 w-20" />
            <Placeholder className="mt-3 h-3 w-36" />
            <Placeholder className="mt-5 h-2 w-full rounded-full" />
          </SkeletonCard>
        </div>
        <ProfileCardSkeleton />
      </div>
    </div>
  );
}
