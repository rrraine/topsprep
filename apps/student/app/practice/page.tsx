'use client';

import { useQuery } from '@tanstack/react-query';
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
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { fetchMockExamEligibility } from '../../lib/mock-exam-api';

const ACTIVE_ITEM_ID = 'practice';

const NEXT_RESET_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/**
 * Practice Area page: Zen Mode / Mock Exam mode cards plus Recent Sessions — the student's last
 * completed Study Area, Zen, and Mock Exam sessions from `student/practice/overview` (a Mock Exam
 * row opens its result). Zen Mode is marked "Recommended" until the student has done mixed
 * practice this study week.
 */
export default function PracticeAreaPage(): React.JSX.Element {
  const router = useRouter();
  const { data, error } = usePracticeAreaOverview();
  const shellProps = useStudentShellProps(ACTIVE_ITEM_ID);
  const { data: eligibility } = useQuery({
    queryKey: ['mock-exam-eligibility'],
    queryFn: fetchMockExamEligibility,
  });

  const mockUsedThisWeek = eligibility?.availability === 'weekly-limit';
  const nextAvailableLabel = eligibility?.nextAvailableAt
    ? NEXT_RESET_FORMATTER.format(new Date(eligibility.nextAvailableAt))
    : null;

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="flex min-w-0 flex-1 flex-col gap-6 pt-4">
        <PageHeader title="Review" subtitle="Pick how you want to study today." />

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
            helperText={
              mockUsedThisWeek && nextAvailableLabel
                ? `Next mock unlocks ${nextAvailableLabel}.`
                : 'Simulate the actual TOPCIT exam experience with timed, full-length practice tests. Once a week.'
            }
            allowanceChip={
              eligibility
                ? mockUsedThisWeek
                  ? { label: 'Used this week', tone: 'used' }
                  : { label: '1 of 1 left this week', tone: 'available' }
                : undefined
            }
            disabled={mockUsedThisWeek}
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
