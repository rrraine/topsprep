'use client';

import {
  PageHeader,
  PebbleStudentShell,
  PracticeModeCard,
  PulseIcon,
  RecentSessionsList,
  SquareCheckIcon,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { usePracticeAreaOverview } from '../../lib/hooks/use-practice-area-overview';
import { useNotificationsOverview } from '../../lib/hooks/use-notifications-overview';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';

const ACTIVE_ITEM_ID = 'practice';

/**
 * Practice Area page: Zen Mode / Mock Exam mode cards plus Recent Sessions — the student's last
 * completed Study Area, Zen, and Mock Exam sessions from `student/practice/overview` (a Mock Exam
 * row opens its result). Zen Mode is marked "Recommended" until the student has done mixed
 * practice this study week.
 */
export default function PracticeAreaPage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = usePracticeAreaOverview();
  const {
    data: notifications,
    markAllRead,
    openItem: openNotification,
    error: notificationsError,
  } = useNotificationsOverview();
  const shellProps = useStudentShellProps(ACTIVE_ITEM_ID);

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="flex min-w-0 flex-1 flex-col gap-6 pt-4">
        {/* TODO(design): same PageHeader/NotificationBell duplication noted on /progress. */}
        <PageHeader
          title="Practice Area"
          subtitle="Choose a mode to get started."
          notificationItems={notifications.items}
          onMarkAllRead={markAllRead}
          onNotificationClick={openNotification}
          notificationsHaveError={Boolean(notificationsError)}
        />

        {error ? (
          <p className="text-[12px] text-pb-red-600">
            Couldn&apos;t reach the practice service — showing empty session history below.
          </p>
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row">
          <PracticeModeCard
            icon={<PulseIcon className="size-6" />}
            title="Zen Mode"
            tagLabel="Adaptive"
            tagColorClasses="bg-pb-green-100 text-pb-green-700"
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
            tagColorClasses="bg-pb-surface-3 text-pb-ink"
            description="Practice with an exam-like set of questions."
            helperText="Simulate the actual TOPCIT exam experience with timed, full-length practice tests. One Mock Exam per week."
            ctaLabel="Start Mock Exam"
            onStart={() => router.push('/practice/mock-exam')}
          />
        </div>

        <div className="flex flex-col gap-3">
          <p className="text-[13px] font-bold text-pb-ink">Recent Sessions</p>
          <RecentSessionsList
            sessions={data.recentSessions}
            onOpenSession={(session) => {
              if (session.href) router.push(session.href);
            }}
          />
        </div>
      </div>
    </PebbleStudentShell>
  );
}
