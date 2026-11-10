'use client';

import { useEffect, useState } from 'react';
import {
  AiTokensBar,
  BenchmarkPanel,
  FocusAreaPanel,
  GoalPanel,
  LookupArrowIcon,
  MonthPanel,
  PbFileTabs,
  PbGuidedTour,
  PbSkeleton,
  PebbleStudentShell,
  StudyRadarPanel,
  TopcitCountdownCard,
  UpNextCard,
  WeekPanel,
  type FocusAreaItem,
} from '@topsprep/ui';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { consumeHandoffToken, stripHandoffHash } from '@topsprep/ui/auth-token';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { useAiGradingBudget } from '../../lib/hooks/use-ai-grading-budget';
import { useGuidedTour } from '../../lib/hooks/use-guided-tour';
import { useStudentDashboardOverview } from '../../lib/hooks/use-student-dashboard-overview';
import { useExamCountdown } from '../../lib/hooks/use-exam-countdown';
import { useMockExamEligibility } from '../../lib/hooks/use-mock-exam-eligibility';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { fetchKnowledgeMap } from '../../lib/progress-api';
import {
  singleTopicPracticeConfig,
  writePendingTargetedConfig,
} from '../../lib/targeted-practice-config';

const ACTIVE_ITEM_ID = 'home';

type LeftTab = 'focus-area' | 'radar' | 'benchmark';
type RightTab = 'week' | 'month' | 'goal';

const LEFT_TABS: Array<{ id: LeftTab; label: string }> = [
  { id: 'focus-area', label: 'Focus area' },
  { id: 'radar', label: 'Study radar' },
  { id: 'benchmark', label: 'Benchmark' },
];

const LEFT_TAB_COPY: Record<LeftTab, { title: string; subtitle: string }> = {
  'focus-area': {
    title: 'Focus area',
    subtitle: 'Sections you should focus on to improve your performance.',
  },
  radar: { title: 'Radar chart', subtitle: 'Your profile across the four TOPCIT domains.' },
  benchmark: { title: 'Benchmark', subtitle: 'Your estimated score against other test-takers.' },
};

const RIGHT_TABS: Array<{ id: RightTab; label: string }> = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
  { id: 'goal', label: 'Goal' },
];

const RIGHT_TAB_TITLE: Record<RightTab, string> = {
  week: 'This week',
  month: 'This month',
  goal: 'Your goal',
};

/** How many of the weakest subtopics the Focus area tab lists (prototype shows about this many
 *  domain rows; subtopics are finer-grained, so the list is capped rather than showing every
 *  topic in the syllabus). */
const FOCUS_AREA_LIMIT = 5;

/** Shared "card with file tabs on top" panel radius (Standards §6.9: top-left radius 0) — same
 *  convention as the Progress page's `FILE_TAB_PANEL_CLASS`. */
const FILE_TAB_PANEL_CLASS =
  'rounded-tr-[22px] rounded-br-[22px] rounded-bl-[22px] rounded-tl-none border border-pb-border bg-pb-surface p-5';

/** "Good morning"/"Good afternoon"/"Good evening" — local time, matching the design's greeting
 * (`screenshots/08-dashboard.jpg`). */
function timeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Student Home dashboard: a time-of-day greeting, the TOPCIT Countdown and Up next cards side by
 * side, the Focus area / Study radar / Benchmark card, and the Week / Month / Goal card, wrapped
 * in the shared `PebbleStudentShell`. Data comes from `useStudentDashboardOverview`, which calls
 * the real `student/dashboard/overview` endpoint, with a skeleton shown during the initial load
 * and the honest all-empty overview on a fetch error — never fabricated sample data. The
 * Benchmark tab is this page's one deliberate exception to the project's no-peer-comparison rule
 * — see `CLOSED_DECISIONS.md`.
 */
export default function StudentDashboardPage(): React.JSX.Element {
  // Must run before any guarded fetch below (e.g. `useStudentDashboardOverview`'s effect) picks
  // up a missing token and gets bounced to sign-in by `authorizedFetch` — see
  // `consumeHandoffToken`'s docs on why this has to be a synchronous render-body call, not a
  // `useEffect`.
  consumeHandoffToken();
  // URL cleanup can't happen during render (see `stripHandoffHash`) — do it after commit.
  useEffect(stripHandoffHash, []);
  const router = useRouter();
  const shellProps = useStudentShellProps(ACTIVE_ITEM_ID);
  const { data, isLoading, error } = useStudentDashboardOverview();
  const countdown = useExamCountdown(data.countdown);
  const { data: mockExamEligibility } = useMockExamEligibility();
  const { data: aiBudget } = useAiGradingBudget();
  const mockExamCoolingDown = mockExamEligibility?.availability === 'cooldown';
  const [tourOpen, setTourOpen] = useGuidedTour('dashboard', shellProps.identity.email);
  const [leftTab, setLeftTab] = useState<LeftTab>('focus-area');
  const [rightTab, setRightTab] = useState<RightTab>('week');
  const knowledgeMapQuery = useQuery({
    queryKey: ['dashboard-knowledge-map'],
    queryFn: ({ signal }) => fetchKnowledgeMap(signal),
    enabled: leftTab === 'focus-area',
  });

  if (isLoading) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <PbSkeleton width={240} height={36} radius={8} />
          <div className="flex flex-wrap gap-5">
            <PbSkeleton height={160} radius={22} className="flex-[0_1_260px]" />
            <PbSkeleton height={160} radius={22} className="flex-[2_1_420px]" />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_380px]">
            <PbSkeleton height={340} radius={22} />
            <PbSkeleton height={340} radius={22} />
          </div>
        </div>
      </PebbleStudentShell>
    );
  }

  const firstName = shellProps.identity.name.split(' ')[0];

  // Flattens the Knowledge Map's Area → Section → Topic tree into subtopic-level rows, sorted
  // weakest-first (nulls — never-practiced topics — sort first, same as "no data yet" is the
  // thing most worth a look). The Focus area tab shows subtopics, not the four M1–M4 domains —
  // `StudyRadarPanel` already covers that level.
  const focusAreaItems: FocusAreaItem[] = (knowledgeMapQuery.data?.areas ?? [])
    .flatMap((area) =>
      area.sections.flatMap((section) =>
        section.topics.map((topic) => ({
          topicId: topic.id,
          areaCode: area.code,
          name: topic.name,
          percent: topic.masteryPercent,
          changeFromPrevious: topic.changeFromPrevious,
        })),
      ),
    )
    .sort((a, b) => (a.percent ?? -1) - (b.percent ?? -1))
    .slice(0, FOCUS_AREA_LIMIT);

  function handlePracticeTopic(item: FocusAreaItem): void {
    writePendingTargetedConfig(singleTopicPracticeConfig(item.areaCode, item.topicId));
    router.push('/practice/targeted');
  }

  const leftTabCopy = LEFT_TAB_COPY[leftTab];

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <div className="flex min-w-0 flex-1 flex-col gap-4">
        <div>
          <h1 className="text-[37.5px] font-bold tracking-[-0.02em] text-pb-ink">
            {timeOfDayGreeting()}, {firstName}
          </h1>
          <p className="text-[13px] text-pb-muted">
            Here&apos;s where you stand and what to focus on studying today.
          </p>
        </div>

        {error ? (
          <p className="text-[12px] text-pb-red-600">
            Couldn&apos;t reach the dashboard service — showing an empty state below.
          </p>
        ) : null}

        <div className="flex flex-wrap items-stretch gap-5">
          {/* `flex` so the countdown card stretches to the row's height when Up next grows. */}
          <div id="d-score" className="flex">
            <TopcitCountdownCard
              days={countdown.days}
              examDateLabel={countdown.examDateLabel}
              onSetExamDateClick={() => router.push('/onboarding')}
            />
          </div>

          <div id="d-next" className="flex flex-[2_1_420px]">
            <UpNextCard
              slides={data.missions}
              // The light illustration in both themes: the card itself stays a light sage in dark
              // mode, so the dark variant looked out of place on it.
              illustrationSrc="/pebble/welcome_study.svg"
              onStartSession={(slide) => {
                if (slide.topicId && slide.domainCode) {
                  writePendingTargetedConfig(
                    singleTopicPracticeConfig(slide.domainCode, slide.topicId),
                  );
                  router.push('/practice/targeted');
                } else {
                  router.push('/practice/zen');
                }
              }}
              needsPlanSetup={!data.studyPlanConfigured}
              onSetUpPlan={() => router.push('/study-plan')}
              onViewPlan={() => router.push('/study-plan')}
              showDiagnosticCta={!data.hasTakenPreAssessment}
              onStartDiagnostic={() => router.push('/pre-assessment')}
              examHasPassed={data.countdown.examHasPassed}
            />
          </div>
        </div>

        {aiBudget ? (
          <AiTokensBar
            strip
            remaining={aiBudget.remaining}
            limit={aiBudget.limit}
            percentRemaining={aiBudget.percentRemaining}
            resetsInSeconds={aiBudget.resetsInSeconds}
            available={aiBudget.available}
          />
        ) : null}

        <div className="flex flex-wrap items-start gap-5">
          <div id="d-weak" className="min-w-0 flex-[2_1_420px]">
            <PbFileTabs
              aria-label="Focus area, study radar or benchmark"
              items={LEFT_TABS}
              activeId={leftTab}
              onChange={(id) => setLeftTab(id as LeftTab)}
            />
            <div className={FILE_TAB_PANEL_CLASS}>
              <div className="mb-5 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                    {leftTabCopy.title}
                  </h2>
                  <p className="mt-1 text-[12px] text-pb-muted">{leftTabCopy.subtitle}</p>
                </div>
                <button
                  type="button"
                  onClick={() => router.push('/progress')}
                  title="View progress"
                  aria-label="View progress"
                  className="relative flex size-9 shrink-0 items-center justify-center rounded-lg text-pb-ink transition-[color,transform] duration-200 hover:-translate-y-0.5 hover:translate-x-0.5 hover:text-pb-green-700"
                >
                  <LookupArrowIcon className="size-[22px]" />
                </button>
              </div>

              {leftTab === 'focus-area' ? (
                <FocusAreaPanel
                  items={focusAreaItems}
                  targetPercent={data.competencyProfile.targetPercent}
                  onPractice={handlePracticeTopic}
                />
              ) : leftTab === 'radar' ? (
                <StudyRadarPanel
                  modules={data.competencyProfile.modules}
                  targetPercent={data.competencyProfile.targetPercent}
                  onOpenModule={(code) => router.push(`/progress?focus=${code}`)}
                  onStartZen={() => router.push('/practice/zen')}
                  onStartMockExam={() => router.push('/practice/mock-exam')}
                  mockExamDisabled={mockExamCoolingDown}
                />
              ) : data.benchmark ? (
                <BenchmarkPanel
                  yourScore={data.benchmark.yourScore}
                  groups={data.benchmark.groups}
                  onEditProfile={() => router.push('/account/profile')}
                />
              ) : (
                <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-pb-border-strong px-6 py-8 text-center">
                  <p className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                    Your benchmark appears after your first Mock Exam
                  </p>
                  <p className="mt-1 max-w-sm text-[12px] text-pb-muted">
                    Take a Mock Exam to see how your score compares against All users, your region,
                    or your school.
                  </p>
                  <button
                    type="button"
                    onClick={
                      mockExamCoolingDown ? undefined : () => router.push('/practice/mock-exam')
                    }
                    disabled={mockExamCoolingDown}
                    className="mt-3 h-10 rounded-full bg-pb-green-700 px-5 text-sm font-semibold text-pb-surface hover:bg-pb-green-800 disabled:cursor-not-allowed disabled:bg-pb-surface-3 disabled:text-pb-muted disabled:hover:bg-pb-surface-3"
                  >
                    Start Mock Exam
                  </button>
                </div>
              )}
            </div>
          </div>

          <div id="d-week" className="min-w-0 flex-[1_1_260px]">
            <PbFileTabs
              aria-label="Week, month or goal"
              items={RIGHT_TABS}
              activeId={rightTab}
              onChange={(id) => setRightTab(id as RightTab)}
            />
            <div className={FILE_TAB_PANEL_CLASS}>
              <h2 className="mb-1 text-[17px] font-bold tracking-[-0.01em] text-pb-ink">
                {RIGHT_TAB_TITLE[rightTab]}
              </h2>
              {rightTab === 'week' ? (
                <WeekPanel
                  daysStudied={data.weeklyProgress.daysStudied}
                  totalDaysInWeek={data.weeklyProgress.totalDaysInWeek}
                  questionsPracticed={data.weeklyProgress.questionsPracticed}
                  accuracyPercent={data.weeklyProgress.accuracyPercent}
                  days={data.weeklyProgress.days}
                  todayLessonsDone={data.weeklyProgress.todayLessonsDone}
                  todayLessonsPlanned={data.weeklyProgress.todayLessonsPlanned}
                />
              ) : rightTab === 'month' ? (
                <MonthPanel
                  currentStreakDays={data.streak.currentStreakDays}
                  activeDaysThisWeek={data.streak.activeDaysThisWeek}
                  heatmap={data.streak.heatmap}
                  hasData={data.streak.hasData}
                />
              ) : (
                <GoalPanel
                  levelLabel={data.goal.levelLabel}
                  currentPoints={data.goal.currentPoints}
                  targetPoints={data.goal.targetPoints}
                  scoreChangePoints={data.goal.scoreChangePoints}
                  scoreChangeSinceLabel={data.goal.scoreChangeSinceLabel}
                  masteryProgress={data.goal.masteryProgress}
                  roughPracticeProgress={data.goal.roughPracticeProgress}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <PbGuidedTour
        steps={GUIDED_TOURS.dashboard}
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </PebbleStudentShell>
  );
}
