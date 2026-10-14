'use client';

import {
  AppSidebar,
  ChevronLeftIcon,
  DashboardEmptyState,
  DashboardSkeleton,
  DEFAULT_ADMIN_NAV_GROUPS,
  DownloadIcon,
  UserProfileActionCard,
  UserProfileHeaderCard,
  UserProfileRadarCard,
  UserProfileRecentSessionsCard,
  UserProfileRoadmapCard,
  UserProfileScoreTrajectoryCard,
  UserProfileStatsRow,
  UserProfileStrengthsCard,
  UserProfileStudyInfoCard,
  UserProfileWeeklyActivityCard,
} from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
} from '@topsprep/ui/session';
import { useParams, useRouter } from 'next/navigation';
import { AdminNotificationBell } from '../../_components/AdminNotificationBell';
import { ADMIN_NAV_ROUTES } from '../../constants/nav-routes.constant';
import { logout } from '../../../lib/auth-api';
import { useUserProfile } from '../../../lib/hooks/use-user-profile';
import {
  EMPTY_USER_PROFILE_STATS,
  EMPTY_USER_PROFILE_STUDY_INFO,
} from '../../../lib/user-profile-api';
import { readUserProfilePreviewHeader } from '../../../lib/user-profile-preview';

const ACTIVE_ITEM_ID = 'user-management';

/**
 * Single User Profile: the template every "View" click in User Management lands on. Data comes
 * from `useUserProfile`, which calls a per-student `admin/users/:id` endpoint — not yet built on
 * the backend (same `auth/` module gap as the User Management list), so every section below
 * renders a skeleton then falls back to its own empty state. The header card is the exception: it
 * reads back the row the list table already fetched (see `user-profile-preview.ts`) so identity
 * isn't blank while the rest of the page waits on a backend that doesn't exist yet.
 */
export default function AdminUserProfilePage(): React.JSX.Element {
  const router = useRouter();
  const sidebarIdentity = deriveSidebarIdentity(getSessionIdentity(), 'Administrator');
  const params = useParams();
  const userId = Array.isArray(params.userId) ? params.userId[0] : (params.userId ?? '');

  const { data, isLoading } = useUserProfile(userId);
  const header = data?.header ?? readUserProfilePreviewHeader(userId);

  const handleNavigate = (id: string): void => {
    const route = ADMIN_NAV_ROUTES[id];
    if (route) router.push(route);
  };

  const handleProfileClick = (): void => {
    router.push('/profile');
  };

  const handleLogoutClick = async (): Promise<void> => {
    try {
      await logout();
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.push('/');
    }
  };

  const handleBackToAllUsers = (): void => {
    router.push('/user-management');
  };

  const isSuspended = header?.status === 'suspended';

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="admin"
        navGroups={DEFAULT_ADMIN_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={handleProfileClick}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: 'Administrator' }}
      />

      <div className="flex min-w-0 flex-1 flex-col bg-cream pt-14 lg:pt-0">
        <div className="flex items-center justify-between gap-3 px-4 pt-5 sm:px-6">
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleBackToAllUsers}
              className="text-sm text-[#99a1af] hover:underline"
            >
              User Management
            </button>
            <ChevronLeftIcon className="size-3 rotate-180 text-[#99a1af]" />
            <span className="truncate text-sm font-semibold text-[#f5b731]">
              {header?.name ?? 'Loading…'}
            </span>
          </div>
          <AdminNotificationBell />
        </div>

        <div className="flex flex-col gap-4 p-4 sm:p-6">
          <button
            type="button"
            onClick={handleBackToAllUsers}
            className="flex w-fit items-center gap-1 text-xs text-[#99a1af] hover:text-[#4a5565]"
          >
            <ChevronLeftIcon className="size-3.5" />
            All Users
          </button>

          {isLoading && !header ? (
            <DashboardSkeleton minHeight={100} />
          ) : header ? (
            <UserProfileHeaderCard header={header} />
          ) : (
            <DashboardEmptyState message="Couldn't load this student's profile." minHeight={100} />
          )}

          {isLoading ? (
            <DashboardSkeleton minHeight={80} />
          ) : (
            <UserProfileStatsRow stats={data?.stats ?? EMPTY_USER_PROFILE_STATS} />
          )}

          {isLoading ? (
            <DashboardSkeleton minHeight={72} />
          ) : (
            <UserProfileActionCard
              title="Account Status"
              description={
                isSuspended
                  ? 'This account is currently suspended. Reactivating will restore login access.'
                  : 'This account is currently active. Suspending will prevent the student from logging in.'
              }
              actionLabel={isSuspended ? 'Reactivate Account' : 'Suspend Account'}
              variant="danger"
            />
          )}

          {isLoading ? (
            <DashboardSkeleton minHeight={72} />
          ) : (
            <UserProfileActionCard
              title="Student Report"
              description="Download a full performance report including scores, roadmap progress, and activity."
              actionLabel="Export Report"
              icon={<DownloadIcon className="size-3.5" />}
            />
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="flex flex-col gap-4">
              {isLoading ? (
                <DashboardSkeleton minHeight={415} />
              ) : (
                <UserProfileRadarCard domainScores={data?.domainScores ?? []} />
              )}
              {isLoading ? (
                <DashboardSkeleton minHeight={190} />
              ) : (
                <UserProfileStrengthsCard
                  strengths={data?.strengths ?? []}
                  focusAreas={data?.focusAreas ?? []}
                />
              )}
            </div>

            <div className="flex flex-col gap-4">
              {isLoading ? (
                <DashboardSkeleton minHeight={357} />
              ) : (
                <UserProfileScoreTrajectoryCard
                  scoreTrajectory={data?.scoreTrajectory ?? []}
                  scoreHistory={data?.scoreHistory ?? []}
                />
              )}
              {isLoading ? (
                <DashboardSkeleton minHeight={322} />
              ) : (
                <UserProfileRoadmapCard roadmapProgress={data?.roadmapProgress ?? []} />
              )}
            </div>

            <div className="flex flex-col gap-4">
              {isLoading ? (
                <DashboardSkeleton minHeight={308} />
              ) : (
                <UserProfileStudyInfoCard
                  studyInfo={data?.studyInfo ?? EMPTY_USER_PROFILE_STUDY_INFO}
                />
              )}
              {isLoading ? (
                <DashboardSkeleton minHeight={243} />
              ) : (
                <UserProfileRecentSessionsCard recentSessions={data?.recentSessions ?? []} />
              )}
              {isLoading ? (
                <DashboardSkeleton minHeight={396} />
              ) : (
                <UserProfileWeeklyActivityCard weeklyActivity={data?.weeklyActivity ?? []} />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
