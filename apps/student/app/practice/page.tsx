'use client';

import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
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
} from '@topsprep/ui/session';

const ACTIVE_ITEM_ID = 'practice';

/**
 * Practice Area page: Zen Mode / Mock Exam mode-selection cards plus a Recent Sessions preview,
 * wrapped in the shared AppSidebar. The mode cards are static marketing copy, so they render
 * fully as designed; Recent Sessions comes from `usePracticeAreaOverview` (calling the
 * `student/practice/overview` endpoint — not yet built), rendering its empty state until the
 * student completes a session. The Zen Mode "Recommended" ribbon is driven by
 * `data.isZenModeRecommended`, which defaults to `false` — there is no adaptive-engine
 * recommendation logic until Sprint 3 (TOPS-AI), so it's hidden pending that team's confirmation
 * rather than removed outright; flip the flag on once a real recommendation exists.
 */
export default function PracticeAreaPage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = usePracticeAreaOverview();
  const {
    data: notifications,
    markAllRead,
    error: notificationsError,
  } = useNotificationsOverview();
  const sidebarIdentity = deriveSidebarIdentity(getSessionIdentity(), 'Student');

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
          notificationsHaveError={Boolean(notificationsError)}
        />

        {error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the practice service — showing empty session history below.
          </p>
        ) : null}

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
            onStart={() => router.push('/practice/coming-soon')}
          />
          <PracticeModeCard
            icon={<SquareCheckIcon className="size-6" />}
            title="Mock Exam"
            tagLabel="Timed"
            tagColorClasses="bg-[#f5ead9] text-[#8a5a24]"
            description="Practice with an exam-like set of questions."
            helperText="Simulate the actual TOPCIT exam experience with timed, full-length practice tests. One Mock Exam per week."
            ctaLabel="Start Mock Exam"
            onStart={() => router.push('/practice/coming-soon')}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-sm font-bold text-[#101828]">Recent Sessions</p>
          <RecentSessionsList sessions={data.recentSessions} />
        </div>
      </div>
    </div>
  );
}
