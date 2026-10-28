'use client';

import { useEffect } from 'react';
import {
  DashboardBarChart,
  DashboardCard,
  DashboardContentDistribution,
  DashboardEmptyState,
  DashboardLineChart,
  DashboardMiniStatCard,
  DashboardRecentActivity,
  DashboardSkeleton,
  DashboardStatCard,
} from '@topsprep/ui';
import { consumeHandoffToken, stripHandoffHash } from '@topsprep/ui/auth-token';
import { useRouter } from 'next/navigation';
import {
  ADMIN_DASHBOARD_KPI_DEFINITIONS,
  ADMIN_DASHBOARD_QUICK_STAT_DEFINITIONS,
} from '../constants/dashboard.constant';
import type { AdminDashboardOverview } from '@topsprep/types';
import { mergeAdminDashboardKpis, mergeAdminDashboardQuickStats } from '../../lib/dashboard-api';
import { useAdminDashboardOverview } from '../../lib/hooks/use-admin-dashboard-overview';
import { AdminShell } from '../_components/AdminShell';

interface DashboardSectionStateProps {
  readonly data: AdminDashboardOverview | null;
  readonly isLoading: boolean;
}

function UserGrowthContent({ data, isLoading }: DashboardSectionStateProps): React.JSX.Element {
  if (isLoading) return <DashboardSkeleton />;
  if (data?.userGrowth.length) return <DashboardLineChart points={data.userGrowth} />;
  return <DashboardEmptyState message="No user growth data available yet." />;
}

function WeeklySessionsContent({ data, isLoading }: DashboardSectionStateProps): React.JSX.Element {
  if (isLoading) return <DashboardSkeleton />;
  if (data?.weeklySessions.length) return <DashboardBarChart points={data.weeklySessions} />;
  return <DashboardEmptyState message="No session data available yet." />;
}

function ContentDistributionContent({
  data,
  isLoading,
}: DashboardSectionStateProps): React.JSX.Element {
  if (isLoading) return <DashboardSkeleton minHeight={270} />;
  if (data?.contentDistribution.length) {
    return <DashboardContentDistribution topics={data.contentDistribution} />;
  }
  return (
    <DashboardEmptyState message="No content distribution data available yet." minHeight={270} />
  );
}

function RecentActivityContent({ data, isLoading }: DashboardSectionStateProps): React.JSX.Element {
  if (isLoading) return <DashboardSkeleton minHeight={270} />;
  if (data?.recentActivity.length) return <DashboardRecentActivity items={data.recentActivity} />;
  return <DashboardEmptyState message="No recent activity yet." minHeight={270} />;
}

/**
 * Admin dashboard: usage KPIs, the User Growth / Weekly Sessions charts, Content Distribution,
 * Recent Activity, and a bottom quick-stats row, wrapped in the Pebble `AdminShell`. Data comes from
 * `useAdminDashboardOverview`, which calls the `admin/dashboard/overview` endpoint — not yet built
 * on the backend (see `apps/api/src/admin/`), so every section below renders its own empty state
 * until that endpoint ships real numbers.
 */
export default function AdminDashboardPage(): React.JSX.Element {
  // Must run before any guarded fetch below (e.g. `useAdminDashboardOverview`'s effect) picks up
  // a missing token and gets bounced to sign-in by `authorizedFetch` — see `consumeHandoffToken`'s
  // docs on why this has to be a synchronous render-body call, not a `useEffect`.
  consumeHandoffToken();
  // URL cleanup can't happen during render (see `stripHandoffHash`) — do it after commit.
  useEffect(stripHandoffHash, []);
  const router = useRouter();
  const { data, isLoading, error } = useAdminDashboardOverview();
  const kpiCards = mergeAdminDashboardKpis(ADMIN_DASHBOARD_KPI_DEFINITIONS, data?.kpis ?? []);
  const quickStats = mergeAdminDashboardQuickStats(
    ADMIN_DASHBOARD_QUICK_STAT_DEFINITIONS,
    data?.quickStats ?? [],
  );

  return (
    <AdminShell
      activeNavId="dashboard"
      title="Dashboard"
      description="How Pebble is doing: users, study sessions, and the content bank."
    >
      <div className="flex flex-col gap-5">
        {error ? (
          <p role="alert" className="text-xs text-pb-red-600">
            Couldn&apos;t reach the dashboard service — showing empty data below.
          </p>
        ) : null}

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <DashboardSkeleton key={index} minHeight={97} />
              ))
            : kpiCards.map((card) => (
                <DashboardStatCard key={card.id} card={card} isEmpty={card.isEmpty} />
              ))}
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <DashboardCard
              title="User Growth"
              subtitle="Registered users over the last 6 months"
              actionLabel="View all →"
            >
              <UserGrowthContent data={data} isLoading={isLoading} />
            </DashboardCard>
          </div>
          <div className="lg:col-span-2">
            <DashboardCard title="Weekly Sessions" subtitle="Study sessions this week">
              <WeeklySessionsContent data={data} isLoading={isLoading} />
            </DashboardCard>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <DashboardCard
              title="Content Distribution"
              subtitle="Questions per topic area"
              actionLabel="Manage →"
              onAction={() => router.push('/content-bank')}
            >
              <ContentDistributionContent data={data} isLoading={isLoading} />
            </DashboardCard>
          </div>
          <div className="lg:col-span-3">
            <DashboardCard title="Recent Activity">
              <RecentActivityContent data={data} isLoading={isLoading} />
            </DashboardCard>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {isLoading
            ? Array.from({ length: 4 }).map((_, index) => (
                <DashboardSkeleton key={index} minHeight={107} />
              ))
            : quickStats.map((stat) => <DashboardMiniStatCard key={stat.id} stat={stat} />)}
        </div>
      </div>
    </AdminShell>
  );
}
