'use client';

import { useSyncExternalStore } from 'react';
import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  PageContentSkeleton,
  PageHeader,
  PracticeModeCard,
  PulseIcon,
  RecentSessionsList,
  SquareCheckIcon,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { STUDENT_NAV_ROUTES } from '../constants/dashboard.constant';
import { logout } from '../../lib/auth-api';
import { usePracticeAreaOverview } from '../../lib/hooks/use-practice-area-overview';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
  AUTH_IDENTITY_COOKIE_NAME,
} from '@topsprep/ui/session';

const ACTIVE_ITEM_ID = 'practice';
const EMPTY_SIDEBAR_IDENTITY = deriveSidebarIdentity(null, 'Student');
const NOOP_SUBSCRIBE = (): (() => void) => () => {};

function hasIdentityCookie(): boolean {
  return document.cookie.includes(`${AUTH_IDENTITY_COOKIE_NAME}=`);
}

function hasNoIdentityCookie(): boolean {
  return false;
}

/**
 * Practice Area page: Zen Mode / Mock Exam mode cards plus Recent Sessions — the student's last
 * completed Study Area, Zen, and Mock Exam sessions from `student/practice/overview` (a Mock Exam
 * row opens its result). Zen Mode is marked "Recommended" until the student has done mixed
 * practice this study week.
 */
export default function PracticeAreaPage(): React.JSX.Element {
  const router = useRouter();
  const identityCookiePresent = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    hasIdentityCookie,
    hasNoIdentityCookie,
  );
  const { data, isLoading, error } = usePracticeAreaOverview();
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();
  const sidebarIdentity = identityCookiePresent
    ? deriveSidebarIdentity(getSessionIdentity(), 'Student')
    : EMPTY_SIDEBAR_IDENTITY;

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

      <div className="flex min-w-0 flex-1 flex-col gap-6 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <PageHeader
          title="Practice Area"
          subtitle="Choose a mode to get started."
          notificationItems={notifications.items}
          onMarkAllRead={markAllRead}
          onNotificationClick={openNotification}
          notificationsHaveError={Boolean(notificationsError)}
        />

        {!isLoading && error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the practice service — showing empty session history below.
          </p>
        ) : null}

        {isLoading ? (
          <PageContentSkeleton includeHeader={false} />
        ) : (
          <>
            <div className="flex flex-col gap-4 sm:flex-row">
              <PracticeModeCard
                icon={<PulseIcon className="size-6" />}
                title="Zen Mode"
                tagLabel="Adaptive"
                tagColorClasses="bg-[#e3f5e6] text-[#1f7a3d]"
                description="Practice with a randomized mix of topics and competencies."
                helperText="The system automatically mixes topics from all domains for a varied, adaptive practice session."
                ctaLabel="Start Zen Mode"
                recommended={data.isZenModeRecommended}
                onStart={() => router.push('/practice/zen')}
              />
              <PracticeModeCard
                icon={<SquareCheckIcon className="size-6" />}
                title="Mock Exam"
                tagLabel="Timed"
                tagColorClasses="bg-[#f5ead9] text-[#8a5a24]"
                description="Practice with an exam-like set of questions."
                helperText="Simulate the actual TOPCIT exam experience with timed, full-length practice tests. One Mock Exam per week."
                ctaLabel="Start Mock Exam"
                onStart={() => router.push('/practice/mock-exam')}
              />
            </div>

            <div className="flex flex-col gap-3">
              <p className="text-sm font-bold text-[#101828]">Recent Sessions</p>
              <RecentSessionsList
                sessions={data.recentSessions}
                onOpenSession={(session) => {
                  if (session.href) router.push(session.href);
                }}
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
