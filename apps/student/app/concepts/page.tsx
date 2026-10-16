'use client';

export const dynamic = 'force-dynamic';

import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  NotificationBell,
  PageContentSkeleton,
  StudyPriorityCard,
  SyllabusModuleCard,
  TopicList,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useSyncExternalStore } from 'react';
import { STUDENT_NAV_ROUTES } from '../constants/dashboard.constant';
import { logout } from '../../lib/auth-api';
import { useStudyPlanOverview } from '../../lib/hooks/use-study-plan-overview';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  AUTH_IDENTITY_COOKIE_NAME,
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
} from '@topsprep/ui/session';

const EMPTY_SIDEBAR_IDENTITY = deriveSidebarIdentity(null, 'Student');
const NOOP_SUBSCRIBE = (): (() => void) => () => {};

// Same hydration-safe identity read as the dashboard: the server has no cookie access here, so it
// renders the empty identity and the client swaps in the real one after hydration.
function hasIdentityCookie(): boolean {
  return document.cookie.includes(`${AUTH_IDENTITY_COOKIE_NAME}=`);
}

function hasNoIdentityCookie(): boolean {
  return false;
}

function EmptyPanel({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-[#e5e7eb] bg-white px-4 py-5 text-center text-xs text-[#99a1af]">
      {message}
    </div>
  );
}

/**
 * @description Concepts page — the student's current priority topic, the TOPCIT syllabus
 * competency areas, and the full topic list. Reads the same study-plan overview as `/study-plan`
 * (which now shows only the roadmap); this was formerly that page's "Concepts" tab.
 */
export default function ConceptsPage(): React.JSX.Element {
  const router = useRouter();
  const { data, isLoading, error } = useStudyPlanOverview();
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();
  const identityCookiePresent = useSyncExternalStore(
    NOOP_SUBSCRIBE,
    hasIdentityCookie,
    hasNoIdentityCookie,
  );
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
        activeItemId="concepts"
        onNavigate={handleNavigate}
        onProfileClick={() => router.push('/profile')}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: '' }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-2xl font-bold text-[#101828]">Concepts</h1>
            <p className="text-sm text-[#6a7282]">Explore TOPCIT competency areas and topics.</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex rounded-full border border-[#e5e7eb] bg-white p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected="false"
                onClick={() => router.push('/study-plan')}
                className="rounded-full px-3 py-1.5 text-xs font-semibold text-[#6a7282] transition-colors hover:bg-[#f3f4f6]"
              >
                Roadmap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected="true"
                className="rounded-full bg-[#101828] px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                Concepts
              </button>
            </div>
            <NotificationBell
              items={notifications.items}
              onMarkAllRead={markAllRead}
              onItemClick={openNotification}
              hasError={Boolean(notificationsError)}
            />
          </div>
        </div>

        {!isLoading && error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the study plan service — showing empty data below.
          </p>
        ) : null}

        {isLoading ? (
          <PageContentSkeleton includeHeader={false} />
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-bold text-[#101828]">Your Priority</p>
              <StudyPriorityCard
                topicName={data.priority.topicName}
                moduleLabel={data.priority.moduleLabel}
                competencyPercent={data.priority.competencyPercent}
                reasonText={data.priority.reasonText}
                recommendedTopicCount={data.priority.recommendedTopicCount}
                estimatedMinutes={data.priority.estimatedMinutes}
                onContinue={() =>
                  router.push(
                    data.priority.topicId
                      ? `/study-plan/session?topicId=${encodeURIComponent(data.priority.topicId)}`
                      : '/practice/zen',
                  )
                }
              />
            </div>
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-[#101828]">TOPCIT Syllabus</p>
                  <p className="text-xs text-[#6a7282]">
                    Explore the official TOPCIT competency areas and practice each topic at your own
                    pace.
                  </p>
                </div>
                <span className="rounded-full bg-[#f3f4f6] px-3 py-1 text-xs text-[#6a7282]">
                  {data.moduleSummaries.length} areas · {data.totalQuestions} questions ·{' '}
                  {data.totalPoints} pts
                </span>
              </div>
              {data.moduleSummaries.length > 0 ? (
                <div className="flex flex-col gap-3 sm:flex-row">
                  {data.moduleSummaries.map((module) => (
                    <SyllabusModuleCard
                      key={module.code}
                      code={module.code}
                      name={module.name}
                      questionsCompleted={module.questionsCompleted}
                      questionsTotal={module.questionsTotal}
                    />
                  ))}
                </div>
              ) : (
                <EmptyPanel message="Syllabus areas will appear when study-plan data is available." />
              )}
            </div>
            <TopicList
              topics={data.topics}
              onPracticeTopic={(topicId) =>
                router.push(`/study-plan/session?topicId=${encodeURIComponent(topicId)}`)
              }
            />
          </div>
        )}
      </div>
    </div>
  );
}
