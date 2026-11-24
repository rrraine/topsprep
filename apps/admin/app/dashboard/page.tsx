'use client';

import {
  DashboardBarChart,
  DashboardCard,
  DashboardContentDistribution,
  DashboardEmptyState,
  DashboardLineChart,
  DashboardRecentActivity,
  DashboardSkeleton,
  PB_BUTTON_BASE,
  PB_BUTTON_SIZE,
  PB_BUTTON_VARIANT,
  PbGuidedTour,
} from '@topsprep/ui';
import { consumeHandoffToken, stripHandoffHash } from '@topsprep/ui/auth-token';
import { useRouter } from 'next/navigation';
import type { DashboardActivityItem } from '@topsprep/types';
import { useEffect, type ReactNode } from 'react';
import { useAdminDashboardOverview } from '../../lib/hooks/use-admin-dashboard-overview';
import { useAdminGuidedTour } from '../../lib/hooks/use-admin-guided-tour';
import { AdminShell } from '../_components/AdminShell';
import { useAdminRole } from '../_components/AdminRoleProvider';
import { DashboardSectionError } from './_components/DashboardSectionError';
import { DashboardSummaryCards } from './_components/DashboardSummaryCards';
import { StudentMasteryCard } from './_components/StudentMasteryCard';

interface SectionStateProps {
  isLoading: boolean;
  hasError: boolean;
  onRetry: () => void;
  /** Whether the section has data to show once loaded. */
  hasData: boolean;
  /** What the section shows, e.g. "user growth", for the error message. */
  what: string;
  emptyMessage: string;
  minHeight?: number;
  children: ReactNode;
}

/**
 * @description The four states every chart/list section goes through: skeleton while loading,
 * "Couldn't load" with Try again on a failed request, an empty state when it loaded with nothing
 * to show, and otherwise the section's content.
 */
function SectionState({
  isLoading,
  hasError,
  onRetry,
  hasData,
  what,
  emptyMessage,
  minHeight = 176,
  children,
}: SectionStateProps): React.JSX.Element {
  if (isLoading) return <DashboardSkeleton minHeight={minHeight} />;
  if (hasError)
    return <DashboardSectionError what={what} onRetry={onRetry} minHeight={minHeight} />;
  if (!hasData) return <DashboardEmptyState message={emptyMessage} minHeight={minHeight} />;
  return <>{children}</>;
}

/** Recent Activity kinds an Admin reviewer sees: question-bank events, not student sign-ups. */
const REVIEWER_ACTIVITY_ICONS: DashboardActivityItem['icon'][] = ['content', 'review'];

/**
 * Admin dashboard, top to bottom:
 * 1. Three summary cards: Students, Question bank, Awaiting review.
 * 2. User Growth and Weekly Sessions charts (with the average sessions per student).
 * 3. Student strengths & weaknesses, a full-width row with an All modules / M1–M4 filter.
 * 4. Content Distribution and Recent Activity, stretched to the same height.
 *
 * Everything comes from one `GET /admin/dashboard/overview` call (`useAdminDashboardOverview`).
 * Each section has its own loading, error (with Try again) and empty state, so one missing
 * figure never blanks the whole page. Rows stack into one column on phones.
 *
 * The Admin reviewer gets a trimmed version: the Students card without its "View students" link,
 * no User Growth or Weekly Sessions, and Recent Activity limited to question-bank events. The API
 * leaves those parts out of a reviewer's response; they're also filtered here so the
 * development-only `/preview/reviewer` (an admin's data, reviewer view) looks the same.
 */
export default function AdminDashboardPage(): React.JSX.Element {
  // Must run before any guarded fetch below (e.g. `useAdminDashboardOverview`'s effect) picks up
  // a missing token and gets bounced to sign-in by `authorizedFetch` — see `consumeHandoffToken`'s
  // docs on why this has to be a synchronous render-body call, not a `useEffect`.
  consumeHandoffToken();
  // URL cleanup can't happen during render (see `stripHandoffHash`) — do it after commit.
  useEffect(stripHandoffHash, []);
  const router = useRouter();
  const isAdmin = useAdminRole() === 'admin';
  const tour = useAdminGuidedTour('dashboard');
  const { data, isLoading, error, retry } = useAdminDashboardOverview();
  const recentActivity = isAdmin
    ? (data?.recentActivity ?? [])
    : (data?.recentActivity ?? []).filter((item) => REVIEWER_ACTIVITY_ICONS.includes(item.icon));
  const hasError = error !== null;
  const avgSessions = data?.summary?.avgSessionsPerStudent;

  const sectionProps = { isLoading, hasError, onRetry: retry };

  return (
    <AdminShell
      activeNavId="dashboard"
      onHelpClick={tour.start}
      title="Dashboard"
      description={
        isAdmin
          ? 'How Pebble is doing: students, study sessions, and where students need help.'
          : 'The question bank at a glance, and the topics where students need help.'
      }
    >
      <div className="flex flex-col gap-5">
        {hasError ? (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-pb-red-300 bg-pb-surface px-4 py-3"
          >
            <p className="text-[13px] text-pb-ink">
              <span className="font-bold text-pb-red-600">
                Couldn&apos;t reach the dashboard service.
              </span>{' '}
              The figures below couldn&apos;t be loaded.
            </p>
            <button
              type="button"
              onClick={retry}
              className={`${PB_BUTTON_BASE} ${PB_BUTTON_SIZE.xs} ${PB_BUTTON_VARIANT.secondary}`}
            >
              Try again
            </button>
          </div>
        ) : null}

        <div id="ad-summary">
          <DashboardSummaryCards
            summary={data?.summary ?? null}
            isLoading={isLoading}
            showStudentsLink={isAdmin}
          />
        </div>

        {isAdmin ? (
          <div id="ad-growth" className="grid grid-cols-1 gap-5 lg:grid-cols-5">
            <div className="min-w-0 lg:col-span-3">
              <DashboardCard
                title="User Growth"
                subtitle="Registered students over the last 6 months"
                actionLabel="View students →"
                onAction={() => router.push('/user-management')}
              >
                <SectionState
                  {...sectionProps}
                  hasData={(data?.userGrowth.length ?? 0) > 0}
                  what="user growth"
                  emptyMessage="No registrations in the last 6 months yet."
                >
                  <DashboardLineChart points={data?.userGrowth ?? []} />
                </SectionState>
              </DashboardCard>
            </div>
            <div className="min-w-0 lg:col-span-2">
              <DashboardCard
                title="Weekly Sessions"
                subtitle={
                  typeof avgSessions === 'number'
                    ? `Study sessions this week · ${avgSessions.toFixed(1)} per student on average`
                    : 'Study sessions this week'
                }
              >
                <SectionState
                  {...sectionProps}
                  hasData={(data?.weeklySessions.length ?? 0) > 0}
                  what="weekly sessions"
                  emptyMessage="No study sessions this week yet."
                >
                  <DashboardBarChart points={data?.weeklySessions ?? []} />
                </SectionState>
              </DashboardCard>
            </div>
          </div>
        ) : null}

        <div id="ad-mastery">
          <StudentMasteryCard
            mastery={data?.studentMastery ?? null}
            isLoading={isLoading}
            hasError={hasError}
            onRetry={retry}
          />
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
          <div id="ad-content" className="min-w-0 lg:col-span-2">
            <DashboardCard
              title="Content Distribution"
              className="h-full"
              subtitle="Questions per topic area"
              actionLabel="Manage →"
              onAction={() => router.push('/content-bank')}
            >
              <SectionState
                {...sectionProps}
                hasData={(data?.contentDistribution.length ?? 0) > 0}
                what="content distribution"
                emptyMessage="No questions in the Content Bank yet."
                minHeight={270}
              >
                <DashboardContentDistribution topics={data?.contentDistribution ?? []} />
              </SectionState>
            </DashboardCard>
          </div>
          <div id="ad-activity" className="min-w-0 lg:col-span-3">
            <DashboardCard
              title="Recent Activity"
              subtitle={isAdmin ? undefined : 'Question bank changes'}
              className="h-full"
            >
              <SectionState
                {...sectionProps}
                hasData={recentActivity.length > 0}
                what="recent activity"
                emptyMessage="No recent activity yet."
                minHeight={270}
              >
                {/* Same cap as Content Distribution, so the two cards in this row stay even. */}
                <div
                  tabIndex={0}
                  aria-label="Recent activity"
                  className="max-h-[270px] overflow-y-auto overscroll-contain rounded-xl pr-2 [scrollbar-gutter:stable] sm:max-h-[320px] lg:max-h-[360px]"
                >
                  <DashboardRecentActivity items={recentActivity} />
                </div>
              </SectionState>
            </DashboardCard>
          </div>
        </div>
      </div>

      <PbGuidedTour steps={tour.steps} open={tour.open} onClose={tour.close} />
    </AdminShell>
  );
}
