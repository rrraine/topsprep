'use client';

export const dynamic = 'force-dynamic';

import { Suspense } from 'react';
import {
  AppSidebar,
  DEFAULT_STUDENT_NAV_GROUPS,
  NotificationBell,
  StudyPriorityCard,
  SyllabusModuleCard,
  TopicList,
} from '@topsprep/ui';
import { useRouter, useSearchParams } from 'next/navigation';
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
import { SYLLABUS_MODULES } from '../constants/study-plan.constant';

const WEEKDAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
function EmptyPanel({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-h-20 items-center justify-center rounded-xl border border-dashed border-[#e5e7eb] bg-white px-4 py-5 text-center text-xs text-[#99a1af]">
      {message}
    </div>
  );
}

function CalendarPanel(): React.JSX.Element {
  const currentDate = new Date();
  const monthLabel = currentDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const firstDay = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1).getDay();
  const leadingEmptyDays = (firstDay + 6) % 7;
  const daysInMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 0).getDate();

  return (
    <section className="rounded-2xl border border-[#e8e4df] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-bold text-[#101828]">Schedule</h2>
        <span className="text-[10px] text-[#99a1af]">No study dates yet</span>
      </div>
      <div className="mb-3 flex items-center justify-between text-xs font-semibold text-[#364153]">
        <button type="button" aria-label="Previous month" className="text-[#99a1af]">
          ‹
        </button>
        <span>{monthLabel}</span>
        <button type="button" aria-label="Next month" className="text-[#99a1af]">
          ›
        </button>
      </div>
      <div className="grid grid-cols-7 gap-y-2 text-center text-[9px] text-[#99a1af]">
        {WEEKDAY_LABELS.map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
        {Array.from({ length: leadingEmptyDays }, (_, index) => (
          <span key={`empty-${index}`} />
        ))}
        {Array.from({ length: daysInMonth }, (_, index) => {
          const dayNumber = index + 1;
          const isToday = dayNumber === currentDate.getDate();
          return (
            <span
              key={dayNumber}
              className={`mx-auto flex size-5 items-center justify-center rounded-full ${isToday ? 'bg-gold font-bold text-[#101828]' : 'text-[#364153]'}`}
            >
              {dayNumber}
            </span>
          );
        })}
      </div>
      <div className="mt-4 flex gap-3 text-[9px] text-[#99a1af]">
        <span>
          <i className="mr-1 inline-block size-1.5 rounded-full bg-gold" />
          Study day
        </span>
        <span>
          <i className="mr-1 inline-block size-1.5 rounded-full bg-[#d1d5dc]" />
          Today
        </span>
      </div>
    </section>
  );
}

function StudyPlanContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data, error } = useStudyPlanOverview();
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();
  const activeTab = searchParams.get('tab') === 'concepts' ? 'concepts' : 'roadmap';
  const activeItemId = 'study-plan';
  const totalQuestionsCompleted = data.moduleSummaries.reduce(
    (total, module) => total + module.questionsCompleted,
    0,
  );
  const totalQuestionsAvailable = data.moduleSummaries.reduce(
    (total, module) => total + module.questionsTotal,
    0,
  );
  const overallProgress =
    totalQuestionsAvailable > 0
      ? Math.round((totalQuestionsCompleted / totalQuestionsAvailable) * 100)
      : 0;
  const weakTopics = data.topics.filter(
    (topic) => topic.status === 'priority' || topic.status === 'developing',
  );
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

  const handleTabChange = (tab: 'roadmap' | 'concepts'): void => {
    router.push(tab === 'concepts' ? '/study-plan?tab=concepts' : '/study-plan');
  };

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId={activeItemId}
        onNavigate={handleNavigate}
        onProfileClick={() => router.push('/profile')}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: '' }}
      />

      <div className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-col gap-1">
            <h1 className="font-heading text-2xl font-bold text-[#101828]">Study Plan</h1>
            <p className="text-sm text-[#6a7282]">What should I study next?</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex rounded-full border border-[#e5e7eb] bg-white p-1" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'roadmap'}
                onClick={() => handleTabChange('roadmap')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'roadmap'
                    ? 'bg-[#101828] text-white'
                    : 'text-[#6a7282] hover:bg-[#f3f4f6]'
                }`}
              >
                Roadmap
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'concepts'}
                onClick={() => handleTabChange('concepts')}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'concepts'
                    ? 'bg-[#101828] text-white'
                    : 'text-[#6a7282] hover:bg-[#f3f4f6]'
                }`}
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

        {error ? (
          <p className="text-xs text-[#ef4444]">
            Couldn&apos;t reach the study plan service — showing empty data below.
          </p>
        ) : null}

        {activeTab === 'roadmap' ? (
          <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1fr)_220px]">
            <div className="flex min-w-0 flex-col gap-4">
              <section className="rounded-2xl border border-[#e8e4df] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.16em] text-[#99a1af] uppercase">
                      Plan progress
                    </p>
                    <p className="mt-1 text-xs text-[#6a7282]">
                      Your TOPCIT goal and study progress
                    </p>
                  </div>
                  {data.totalQuestions > 0 ? (
                    <p className="text-sm font-bold text-[#101828]">
                      {data.totalQuestions} questions
                    </p>
                  ) : null}
                </div>
                <div className="mt-4">
                  <div className="h-2 rounded-full bg-[#eceae7]">
                    <div
                      className="h-full rounded-full bg-gold"
                      style={{ width: `${overallProgress}%` }}
                    />
                  </div>
                  {data.moduleSummaries.length === 0 ? (
                    <p className="mt-2 text-[10px] text-[#99a1af]">No progress data yet</p>
                  ) : null}
                </div>
                <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {SYLLABUS_MODULES.map(({ code: moduleCode }) => {
                    const moduleSummary = data.moduleSummaries.find(
                      (summary) => summary.code === moduleCode,
                    );
                    const progress =
                      moduleSummary && moduleSummary.questionsTotal > 0
                        ? Math.round(
                            (moduleSummary.questionsCompleted / moduleSummary.questionsTotal) * 100,
                          )
                        : 0;
                    return (
                      <div key={moduleCode} className="rounded-lg bg-[#f8f8f7] p-3">
                        <div className="flex justify-between text-[10px] font-semibold text-[#364153]">
                          <span>{moduleCode}</span>
                          <span>{moduleSummary ? `${progress}%` : '—'}</span>
                        </div>
                        {moduleSummary ? (
                          <p className="mt-1 truncate text-xs text-[#6a7282]">
                            {moduleSummary.name}
                          </p>
                        ) : null}
                        <div className="mt-3 h-1 rounded-full bg-[#eceae7]">
                          <div
                            className="h-full rounded-full bg-gold"
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-[#e8e4df] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.16em] text-[#99a1af] uppercase">
                      Weak areas
                    </p>
                    <p className="mt-1 text-xs text-[#6a7282]">Study these first</p>
                  </div>
                  {weakTopics.length > 0 ? (
                    <span className="text-[10px] text-[#99a1af]">{weakTopics.length} topics</span>
                  ) : null}
                </div>
                {weakTopics.length > 0 ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    {weakTopics.map((topic) => (
                      <div key={topic.id} className="rounded-xl bg-[#eef9fb] px-3 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-xs font-semibold text-[#101828]">
                            {topic.name}
                          </span>
                          <span className="text-[10px] font-bold text-[#2a8291]">
                            {topic.competencyPercent !== null ? `${topic.competencyPercent}%` : '—'}
                          </span>
                        </div>
                        <div className="mt-2 h-1 rounded-full bg-white">
                          <div
                            className="h-full rounded-full bg-[#22b8cf]"
                            style={{ width: `${topic.competencyPercent ?? 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyPanel message="Weak areas will appear after the diagnostic assessment." />
                )}
              </section>

              <section className="rounded-2xl border border-[#e8e4df] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] font-bold tracking-[0.16em] text-[#99a1af] uppercase">
                      This week
                    </p>
                    <p className="mt-1 text-xs font-semibold text-[#101828]">Your study schedule</p>
                  </div>
                  <span className="rounded-full bg-[#f8f8f7] px-2 py-1 text-[10px] text-[#99a1af]">
                    No week selected
                  </span>
                </div>
                <EmptyPanel message="No study sessions are scheduled yet." />
              </section>
            </div>

            <aside className="flex min-w-0 flex-col gap-4">
              <section className="rounded-2xl border border-[#e8e4df] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
                <p className="text-[10px] font-bold tracking-[0.16em] text-[#d5a51a] uppercase">
                  Today
                </p>
                <h2 className="mt-1 text-sm font-bold text-[#101828]">Today&apos;s queue</h2>
                <div className="mt-3">
                  <EmptyPanel message="No sessions queued" />
                </div>
                <button
                  type="button"
                  disabled
                  className="mt-3 h-9 w-full rounded-full bg-[#f3f4f6] text-xs font-semibold text-[#99a1af]"
                >
                  Start all
                </button>
              </section>
              <CalendarPanel />
              <section className="rounded-2xl border border-[#e8e4df] bg-white p-4 shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
                <p className="text-[10px] font-bold tracking-[0.16em] text-[#99a1af] uppercase">
                  Up next
                </p>
                <div className="mt-3">
                  <EmptyPanel message="Nothing scheduled yet" />
                </div>
              </section>
            </aside>
          </div>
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

export default function StudyPlanPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <StudyPlanContent />
    </Suspense>
  );
}
