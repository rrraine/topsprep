'use client';

import { useSyncExternalStore } from 'react';
import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  StreakHeatmapCard,
  StudentDashboardSkeleton,
  TodaysMissionCard,
  TopcitCountdownCard,
  TopcitProfileCard,
  WeeklyProgressCard,
  WelcomeGoalCard,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { STUDENT_NAV_ROUTES } from '../constants/dashboard.constant';
import { logout } from '../../lib/auth-api';
import { useStudentDashboardOverview } from '../../lib/hooks/use-student-dashboard-overview';
import { useExamCountdown } from '../../lib/hooks/use-exam-countdown';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
  AUTH_IDENTITY_COOKIE_NAME,
} from '@topsprep/ui/session';

const ACTIVE_ITEM_ID = 'home';
const EMPTY_SIDEBAR_IDENTITY = deriveSidebarIdentity(null, 'Student');
const NOOP_SUBSCRIBE = (): (() => void) => () => {};

function hasIdentityCookie(): boolean {
  return document.cookie.includes(`${AUTH_IDENTITY_COOKIE_NAME}=`);
}

function hasNoIdentityCookie(): boolean {
  return false;
}

/**
 * Student Home dashboard: the welcome/goal hero, Today's Mission, Weekly Progress, TOPCIT
 * Countdown, Study Streak, and the TOPCIT competency profile (radar + per-module bars), wrapped
 * in the shared AppSidebar. Data comes from `useStudentDashboardOverview`, which calls the
 * `student/dashboard/overview` endpoint — not yet built on the backend (see `apps/api/src/student/`).
 * An initial skeleton stands in for the widgets while the request is pending; after it settles,
 * widgets fall back to their empty/zero states until the endpoint ships real numbers. No
 * peer/leaderboard/aggregate data appears anywhere on this page, per the project's
 * non-negotiable student-privacy constraint (SRS §3.4 Security).
 */
export default function StudentDashboardPage(): React.JSX.Element {
  const router = useRouter();
  const identityCookiePresent = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    hasIdentityCookie,
    hasNoIdentityCookie,
  );
  const sidebarIdentity = identityCookiePresent
    ? deriveSidebarIdentity(getSessionIdentity(), 'Student')
    : EMPTY_SIDEBAR_IDENTITY;
  const { data, isLoading, error } = useStudentDashboardOverview();
  const countdown = useExamCountdown(data.countdown);
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();
  const handleNavigate = (id: string): void => {
    const route = STUDENT_NAV_ROUTES[id];
    if (route) router.push(route);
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

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId={ACTIVE_ITEM_ID}
        onNavigate={handleNavigate}
        onProfileClick={() => router.push('/profile')}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: '' }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-4 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        {isLoading ? <StudentDashboardSkeleton /> : null}
        {!isLoading && error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the dashboard service — showing empty data below.
          </p>
        ) : null}

        {!isLoading ? (
          <>
            <div className="flex flex-col gap-4 lg:flex-row">
              <WelcomeGoalCard
                studentName={null}
                daysUntilExam={data.daysUntilExam}
                notificationItems={notifications.items}
                onMarkAllRead={markAllRead}
                onNotificationClick={openNotification}
                notificationsHaveError={Boolean(notificationsError)}
                goalLevelLabel={data.goal.levelLabel}
                goalCurrentPoints={data.goal.currentPoints}
                goalTargetPoints={data.goal.targetPoints}
                goalPointsToNextLevel={data.goal.pointsToNextLevel}
              />
              <TodaysMissionCard
                moduleLabel={data.mission.moduleLabel}
                isPriority={data.mission.isPriority}
                description={data.mission.description}
                reasonText={data.mission.reasonText}
                activityCount={data.mission.activityCount}
                estimatedMinutes={data.mission.estimatedMinutes}
                onStartMission={() =>
                  router.push(
                    data.mission.topicId
                      ? `/study-plan/session?topicId=${encodeURIComponent(data.mission.topicId)}`
                      : '/practice/zen',
                  )
                }
              />
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
              <div className="flex flex-col gap-4">
                <WeeklyProgressCard
                  daysStudied={data.weeklyProgress.daysStudied}
                  totalDaysInWeek={data.weeklyProgress.totalDaysInWeek}
                  questionsPracticed={data.weeklyProgress.questionsPracticed}
                  accuracyPercent={data.weeklyProgress.accuracyPercent}
                  days={data.weeklyProgress.days}
                />
                <TopcitCountdownCard
                  days={countdown.days}
                  hours={countdown.hours}
                  minutes={countdown.minutes}
                  examDateLabel={countdown.examDateLabel}
                  goalLevelLabel={countdown.goalLevelLabel}
                  onSetExamDateClick={() => router.push('/onboarding')}
                />
                <StreakHeatmapCard
                  currentStreakDays={data.streak.currentStreakDays}
                  activeDaysThisWeek={data.streak.activeDaysThisWeek}
                  heatmap={data.streak.heatmap}
                  hasData={data.streak.hasData}
                />
              </div>

              <TopcitProfileCard
                modules={data.competencyProfile.modules}
                targetPercent={data.competencyProfile.targetPercent}
                focusModuleLabel={data.competencyProfile.focusModuleLabel}
                strongestModuleLabel={data.competencyProfile.strongestModuleLabel}
                onOpenModule={(code) => router.push(`/progress?focus=${code}`)}
                onViewProgress={() => router.push('/progress?tab=radar')}
              />
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}
