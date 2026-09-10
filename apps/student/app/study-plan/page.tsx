'use client';

import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  PageHeader,
  StudyPriorityCard,
  SyllabusModuleCard,
  TopicList,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { STUDENT_NAV_ROUTES } from '../constants/dashboard.constant';
import { logout } from '../../lib/auth-api';
import { useStudyPlanOverview } from '../../lib/hooks/use-study-plan-overview';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
} from '@topsprep/ui/session';

const ACTIVE_ITEM_ID = 'study-plan';

/**
 * Study Plan page: a single "Your Priority" recommendation, the 4-module TOPCIT syllabus
 * overview, and the full expandable topic list, wrapped in the shared AppSidebar. Data comes
 * from `useStudyPlanOverview`, which calls the `student/study-plan/overview` endpoint — not yet
 * built on the backend — so the priority card, module fractions, and topic statuses all render
 * their empty states (see `EMPTY_STUDY_PLAN_OVERVIEW`) until the diagnostic assessment and
 * adaptive engine produce real data. Topic *names* come from a static syllabus reference list
 * (`DEFAULT_SYLLABUS_TOPICS`) since those are content-bank facts, not per-student results.
 */
export default function StudyPlanPage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = useStudyPlanOverview();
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

      <div className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <PageHeader
          title="Study Plan"
          subtitle="Your personalized path to your TOPCIT goal."
          notificationItems={notifications.items}
          onMarkAllRead={markAllRead}
          notificationsHaveError={Boolean(notificationsError)}
        />

        {error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the study plan service — showing empty data below.
          </p>
        ) : null}

        <div className="flex flex-col gap-2">
          <p className="text-sm font-bold text-[#101828]">🎯 Your Priority</p>
          <StudyPriorityCard
            topicName={data.priority.topicName}
            moduleLabel={data.priority.moduleLabel}
            competencyPercent={data.priority.competencyPercent}
            reasonText={data.priority.reasonText}
            recommendedTopicCount={data.priority.recommendedTopicCount}
            estimatedMinutes={data.priority.estimatedMinutes}
            onContinue={() => router.push('/study-plan/session')}
          />
        </div>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-[#101828]">🌱 TOPCIT Syllabus</p>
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
        </div>

        <TopicList topics={data.topics} />
      </div>
    </div>
  );
}
