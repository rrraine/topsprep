import type { ReactNode } from 'react';

function SkeletonBar({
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

function LoadingCard({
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

export function PageContentSkeleton({
  includeHeader = true,
  announce = true,
}: Readonly<{ includeHeader?: boolean; announce?: boolean }>): React.JSX.Element {
  return (
    <div
      className="flex flex-col gap-5"
      role={announce ? 'status' : undefined}
      aria-label={announce ? 'Loading page' : undefined}
      aria-busy={announce ? 'true' : undefined}
    >
      {announce ? <span className="sr-only">Loading page</span> : null}
      {includeHeader ? (
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-2">
            <SkeletonBar className="h-6 w-44" />
            <SkeletonBar className="h-3 w-64 max-w-full" />
          </div>
          <SkeletonBar className="h-9 w-28 rounded-full" />
        </div>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <LoadingCard key={index} className="min-h-[130px]">
            <SkeletonBar className="h-4 w-2/3" />
            <SkeletonBar className="mt-5 h-3 w-full" />
            <SkeletonBar className="mt-2 h-3 w-4/5" />
          </LoadingCard>
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,1fr)]">
        <LoadingCard className="min-h-[300px]">
          <SkeletonBar className="h-4 w-36" />
          <SkeletonBar className="mt-5 h-[220px] w-full" />
        </LoadingCard>
        <LoadingCard className="min-h-[300px]">
          <SkeletonBar className="h-4 w-32" />
          <div className="mt-5 flex flex-col gap-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <SkeletonBar className="h-3 w-full" />
                <SkeletonBar className="h-3 w-3/4" />
              </div>
            ))}
          </div>
        </LoadingCard>
      </div>
    </div>
  );
}

export function AppRouteSkeleton({
  role,
}: Readonly<{ role: 'student' | 'admin' }>): React.JSX.Element {
  return (
    <div
      className="flex min-h-screen w-full bg-cream"
      role="status"
      aria-label="Loading page"
      aria-busy="true"
    >
      <span className="sr-only">Loading page</span>
      <aside
        className="hidden w-[260px] shrink-0 flex-col border-r border-[#f3f4f6] bg-white p-5 lg:flex"
        aria-hidden="true"
      >
        <SkeletonBar className="mb-8 h-8 w-36" />
        <SkeletonBar className="mb-5 h-3 w-20" />
        <div className="flex flex-col gap-3">
          {Array.from({ length: role === 'student' ? 6 : 5 }).map((_, index) => (
            <SkeletonBar key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
        <SkeletonBar className="mt-auto h-12 w-full rounded-lg" />
      </aside>
      <main className="flex min-w-0 flex-1 flex-col gap-5 p-4 pt-16 sm:p-6 lg:pt-6">
        <PageContentSkeleton announce={false} includeHeader={false} />
      </main>
    </div>
  );
}
