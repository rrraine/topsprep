'use client';

import { useEffect, useState } from 'react';
import {
  PbFileTabs,
  PbGuidedTour,
  PbSkeleton,
  PebbleStudentShell,
  StreakHeatmapCard,
  TopcitCountdownCard,
  TopcitProfileCard,
  UpNextCard,
  WeakAreasCard,
  WeeklyProgressCard,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { consumeHandoffToken, stripHandoffHash } from '@topsprep/ui/auth-token';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { useStudentDashboardOverview } from '../../lib/hooks/use-student-dashboard-overview';
import { useExamCountdown } from '../../lib/hooks/use-exam-countdown';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';

const ACTIVE_ITEM_ID = 'home';

type AnalysisTab = 'weak' | 'radar';
type ActivityTab = 'week' | 'month';

const ANALYSIS_TABS: Array<{ id: AnalysisTab; label: string }> = [
  { id: 'weak', label: 'Weak areas' },
  { id: 'radar', label: 'Study radar' },
];

const ACTIVITY_TABS: Array<{ id: ActivityTab; label: string }> = [
  { id: 'week', label: 'Week' },
  { id: 'month', label: 'Month' },
];

/** Standards §6.9: a file-tab panel's top-left radius is 0, so the active tab merges into it. */
const FILE_TAB_PANEL_CLASS =
  'rounded-tr-[22px] rounded-br-[22px] rounded-bl-[22px] rounded-tl-none border border-pb-border bg-pb-surface px-[26px] py-6';

/** "Good morning"/"Good afternoon"/"Good evening" — local time, matching the design's greeting
 * (`screenshots/08-dashboard.jpg`). */
function timeOfDayGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

/**
 * Student Home dashboard: a time-of-day greeting, the TOPCIT Countdown card, "Up next", Weekly
 * Progress, Study Streak, and the TOPCIT competency profile (radar + per-module bars), wrapped
 * in the shared `PebbleStudentShell`. Data comes from `useStudentDashboardOverview`, which calls
 * the real `student/dashboard/overview` endpoint, with a skeleton shown during the initial load
 * and the honest all-empty overview on a fetch error — never fabricated sample data. No
 * peer/leaderboard/aggregate data appears anywhere on this page, per the project's non-negotiable
 * student-privacy constraint (SRS §3.4 Security).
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
  const [tourOpen, setTourOpen] = useState(false);
  const [analysisTab, setAnalysisTab] = useState<AnalysisTab>('weak');
  const [activityTab, setActivityTab] = useState<ActivityTab>('week');

  if (isLoading) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="flex min-w-0 flex-1 flex-col gap-4 pt-4">
          <PbSkeleton width={240} height={36} radius={8} />
          <PbSkeleton height={140} radius={22} className="max-w-[400px]" />
          <PbSkeleton height={160} radius={22} />
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[380px_1fr]">
            <div className="flex flex-col gap-4">
              <PbSkeleton height={220} radius={22} />
              <PbSkeleton height={140} radius={22} />
            </div>
            <PbSkeleton height={340} radius={22} />
          </div>
        </div>
      </PebbleStudentShell>
    );
  }

  const firstName = shellProps.identity.name.split(' ')[0];

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <div className="flex min-w-0 flex-1 flex-col gap-4 pt-4">
        <div>
          <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">
            {timeOfDayGreeting()}, {firstName}
          </h1>
          <p className="text-[13px] text-pb-muted">
            Here&apos;s where you stand and what to focus on studying today.
          </p>
        </div>

        {error ? (
          <p className="text-[12px] text-pb-red-600">
            Couldn&apos;t reach the dashboard service — showing sample data below.
          </p>
        ) : null}

        <div id="d-score">
          <TopcitCountdownCard
            days={countdown.days}
            examDateLabel={countdown.examDateLabel}
            onSetExamDateClick={() => router.push('/onboarding')}
          />
        </div>

        <div id="d-next">
          <UpNextCard
            moduleLabel={data.mission.moduleLabel}
            description={data.mission.description}
            reasonText={data.mission.reasonText}
            // `screenshots/28-dashboard-dark.jpg`: the illustration keeps its light backdrop and
            // colors unchanged in dark mode — only the card around it goes dark green.
            illustrationSrc="/pebble/welcome.svg"
            onStartSession={() =>
              router.push(
                data.mission.topicId
                  ? `/study-plan/session?topicId=${encodeURIComponent(data.mission.topicId)}`
                  : '/practice/zen',
              )
            }
            onViewPlan={() => router.push('/study-plan')}
          />
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* "Weak areas / Study radar" (SCREEN_SPECS §S4, Standards §6.9 file tabs). */}
          <div id="d-weak">
            <PbFileTabs
              aria-label="Weak areas or study radar"
              items={ANALYSIS_TABS}
              activeId={analysisTab}
              onChange={(id) => setAnalysisTab(id as AnalysisTab)}
            />
            <div className={FILE_TAB_PANEL_CLASS}>
              {analysisTab === 'weak' ? (
                <WeakAreasCard
                  modules={data.competencyProfile.modules}
                  onOpenModule={(code) => router.push(`/progress?focus=${code}`)}
                />
              ) : (
                <TopcitProfileCard
                  modules={data.competencyProfile.modules}
                  targetPercent={data.competencyProfile.targetPercent}
                  focusModuleLabel={data.competencyProfile.focusModuleLabel}
                  strongestModuleLabel={data.competencyProfile.strongestModuleLabel}
                  onOpenModule={(code) => router.push(`/progress?focus=${code}`)}
                  onViewProgress={() => router.push('/progress?tab=radar')}
                />
              )}
            </div>
          </div>

          {/* "Your week / Month" (SCREEN_SPECS §S4, Standards §6.9 file tabs). */}
          <div id="d-week">
            <PbFileTabs
              aria-label="This week or month"
              items={ACTIVITY_TABS}
              activeId={activityTab}
              onChange={(id) => setActivityTab(id as ActivityTab)}
            />
            <div className={FILE_TAB_PANEL_CLASS}>
              {activityTab === 'week' ? (
                <WeeklyProgressCard
                  daysStudied={data.weeklyProgress.daysStudied}
                  totalDaysInWeek={data.weeklyProgress.totalDaysInWeek}
                  questionsPracticed={data.weeklyProgress.questionsPracticed}
                  accuracyPercent={data.weeklyProgress.accuracyPercent}
                  days={data.weeklyProgress.days}
                />
              ) : (
                <StreakHeatmapCard
                  currentStreakDays={data.streak.currentStreakDays}
                  activeDaysThisWeek={data.streak.activeDaysThisWeek}
                  heatmap={data.streak.heatmap}
                  hasData={data.streak.hasData}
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
