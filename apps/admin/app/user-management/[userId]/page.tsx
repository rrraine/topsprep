'use client';

import {
  ChevronLeftIcon,
  DashboardEmptyState,
  DashboardSkeleton,
  DownloadIcon,
  PB_ICON_BUTTON,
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
import { useParams, useRouter } from 'next/navigation';
import { AdminShell } from '../../_components/AdminShell';
import { useUserProfile } from '../../../lib/hooks/use-user-profile';
import {
  EMPTY_USER_PROFILE_STATS,
  EMPTY_USER_PROFILE_STUDY_INFO,
} from '../../../lib/user-profile-api';
import { readUserProfilePreviewHeader } from '../../../lib/user-profile-preview';

/**
 * Single User Profile: the template every "View" click in User Management lands on. Data comes
 * from `useUserProfile` (`GET /admin/users/:id`). The header card falls back to the row the list
 * table already fetched (see `user-profile-preview.ts`) while loading or if the request fails.
 */
export default function AdminUserProfilePage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams();
  const userId = Array.isArray(params.userId) ? params.userId[0] : (params.userId ?? '');

  const { data, isLoading } = useUserProfile(userId);
  const header = data?.header ?? readUserProfilePreviewHeader(userId);

  const handleBackToAllUsers = (): void => {
    router.push('/user-management');
  };

  const isSuspended = header?.status === 'suspended';

  return (
    <AdminShell
      activeNavId="user-management"
      title={header?.name ?? 'Student profile'}
      description="Student profile · scores, roadmap progress, and study activity."
      titleLeading={
        <button
          type="button"
          onClick={handleBackToAllUsers}
          aria-label="Back to User Management"
          title="Back to User Management"
          className={`${PB_ICON_BUTTON} size-9 border-pb-border-strong`}
        >
          <ChevronLeftIcon className="size-4" />
        </button>
      }
    >
      <div className="flex flex-col gap-5">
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

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="flex min-w-0 flex-col gap-5">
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

          <div className="flex min-w-0 flex-col gap-5">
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

          <div className="flex min-w-0 flex-col gap-5">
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
    </AdminShell>
  );
}
