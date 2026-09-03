'use client';

import {
  AppSidebar,
  BellIcon,
  DashboardBarChart,
  DashboardCard,
  DashboardContentDistribution,
  DashboardEmptyState,
  DashboardLineChart,
  DashboardMiniStatCard,
  DashboardRecentActivity,
  DashboardSkeleton,
  DashboardStatCard,
  DEFAULT_ADMIN_NAV_GROUPS,
} from '@topsprep/ui';
import { clearSessionCookie } from '@topsprep/ui/session';
import { useRouter } from 'next/navigation';
import {
  ADMIN_DASHBOARD_KPI_DEFINITIONS,
  ADMIN_DASHBOARD_QUICK_STAT_DEFINITIONS,
} from '../constants/dashboard.constant';
import { ADMIN_NAV_ROUTES } from '../constants/nav-routes.constant';
import { mergeAdminDashboardKpis, mergeAdminDashboardQuickStats } from '../../lib/dashboard-api';
import { useAdminDashboardOverview } from '../../lib/hooks/use-admin-dashboard-overview';

const ACTIVE_ITEM_ID = 'dashboard';

/**
 * Admin dashboard: usage KPIs, the User Growth / Weekly Sessions charts, Content Distribution,
 * Recent Activity, and a bottom quick-stats row, wrapped in the shared AppSidebar. Data comes from
 * `useAdminDashboardOverview`, which calls the `admin/dashboard/overview` endpoint — not yet built
 * on the backend (see `apps/api/src/admin/`), so every section below renders its own empty state
 * until that endpoint ships real numbers.
 */
export default function AdminDashboardPage(): React.JSX.Element {
  const router = useRouter();
  const { data, isLoading, error } = useAdminDashboardOverview();
  const kpiCards = mergeAdminDashboardKpis(ADMIN_DASHBOARD_KPI_DEFINITIONS, data?.kpis ?? []);
  const quickStats = mergeAdminDashboardQuickStats(
    ADMIN_DASHBOARD_QUICK_STAT_DEFINITIONS,
    data?.quickStats ?? [],
  );

  const handleNavigate = (id: string): void => {
    const route = ADMIN_NAV_ROUTES[id];
    if (route) router.push(route);
  };

  const handleProfileClick = (): void => {
    router.push('/profile');
  };

  const handleLogoutClick = (): void => {
    clearSessionCookie();
    router.push('/');
  };

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="admin"
        navGroups={DEFAULT_ADMIN_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={handleProfileClick}
        onLogoutClick={handleLogoutClick}
        user={{ name: 'Prof. Ana Perez', subtitle: 'Administrator', initials: 'AP' }}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-cream pt-14 lg:pt-0">
        <div className="flex items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <p className="text-sm font-semibold text-[#f5b731]">Dashboard</p>
          <button
            type="button"
            aria-label="Notifications"
            className="flex size-10 shrink-0 items-center justify-center rounded-full bg-white shadow-md"
          >
            <BellIcon className="size-[18px] text-[#4a5565]" />
          </button>
        </div>

        <div className="flex flex-col gap-5 p-4 sm:p-6">
          {error ? (
            <p className="text-xs text-[#ef4444]">
              Couldn&apos;t reach the dashboard service — showing empty data below.
            </p>
          ) : null}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {isLoading
              ? Array.from({ length: 4 }).map((_, index) => (
                  <DashboardSkeleton key={index} minHeight={97} />
                ))
              : kpiCards.map((card) => (
                  <DashboardStatCard key={card.id} card={card} isEmpty={card.isEmpty} />
                ))}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <div className="lg:col-span-3">
              <DashboardCard
                title="User Growth"
                subtitle="Registered users over the last 6 months"
                actionLabel="View all →"
              >
                {isLoading ? (
                  <DashboardSkeleton />
                ) : data && data.userGrowth.length > 0 ? (
                  <DashboardLineChart points={data.userGrowth} />
                ) : (
                  <DashboardEmptyState message="No user growth data available yet." />
                )}
              </DashboardCard>
            </div>
            <div className="lg:col-span-2">
              <DashboardCard title="Weekly Sessions" subtitle="Study sessions this week">
                {isLoading ? (
                  <DashboardSkeleton />
                ) : data && data.weeklySessions.length > 0 ? (
                  <DashboardBarChart points={data.weeklySessions} />
                ) : (
                  <DashboardEmptyState message="No session data available yet." />
                )}
              </DashboardCard>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <DashboardCard
                title="Content Distribution"
                subtitle="Questions per topic area"
                actionLabel="Manage →"
                onAction={() => router.push('/content-bank')}
              >
                {isLoading ? (
                  <DashboardSkeleton minHeight={270} />
                ) : data && data.contentDistribution.length > 0 ? (
                  <DashboardContentDistribution topics={data.contentDistribution} />
                ) : (
                  <DashboardEmptyState
                    message="No content distribution data available yet."
                    minHeight={270}
                  />
                )}
              </DashboardCard>
            </div>
            <div className="lg:col-span-3">
              <DashboardCard title="Recent Activity">
                {isLoading ? (
                  <DashboardSkeleton minHeight={270} />
                ) : data && data.recentActivity.length > 0 ? (
                  <DashboardRecentActivity items={data.recentActivity} />
                ) : (
                  <DashboardEmptyState message="No recent activity yet." minHeight={270} />
                )}
              </DashboardCard>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {isLoading
              ? Array.from({ length: 4 }).map((_, index) => (
                  <DashboardSkeleton key={index} minHeight={107} />
                ))
              : quickStats.map((stat) => <DashboardMiniStatCard key={stat.id} stat={stat} />)}
          </div>
        </div>
      </div>
    </div>
  );
}
