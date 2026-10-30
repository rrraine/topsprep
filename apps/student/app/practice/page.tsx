'use client';

import { useQuery } from '@tanstack/react-query';
import {
  MockExamIcon,
  PageHeader,
  PbGuidedTour,
  PebbleStudentShell,
  PracticeModeCard,
  PulseIcon,
  RecentSessionsList,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { usePracticeAreaOverview } from '../../lib/hooks/use-practice-area-overview';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { fetchMockExamEligibility } from '../../lib/mock-exam-api';

const ACTIVE_ITEM_ID = 'practice';

const NEXT_RESET_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

/** The upcoming Monday (Asia/Manila), for the Mock Exam allowance note's "resets Mon, Oct 26" —
 *  the weekly cycle boundary, shown whether or not this week's attempt has been used yet. */
function upcomingMondayLabel(now: Date): string {
  const manilaNow = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Manila' }));
  const daysUntilMonday = (8 - manilaNow.getDay()) % 7 || 7;
  const monday = new Date(manilaNow);
  monday.setDate(manilaNow.getDate() + daysUntilMonday);
  return NEXT_RESET_FORMATTER.format(monday);
}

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
  const [tourOpen, setTourOpen] = useState(false);

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <PageHeader title="Review" subtitle="Pick how you want to study today." />

        {error ? (
          <p className="text-[12px] text-pb-red-600">
            Couldn&apos;t reach the practice service — showing empty session history below.
          </p>
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row">
          <div id="r-zen" className="flex-1">
            <PracticeModeCard
              icon={<PulseIcon className="size-6" />}
              title="Zen Mode"
              eyebrow="No clock · no pressure"
              description="Untimed questions from your weak areas, with an explanation right after every answer."
              chips={['Untimed', 'Instant feedback']}
              tone="green"
              onStart={() => router.push('/practice/zen')}
            />
          </div>
          <div id="r-mock" className="flex-1">
            <PracticeModeCard
              icon={<MockExamIcon className="size-6" />}
              title="Mock Exam"
              eyebrow="Real TOPCIT simulation"
              description="A full timed run across all four domains. You get an estimated TOPCIT score at the end."
              chips={['75 questions', '150 min', 'Scored']}
              note={
                mockUsedThisWeek && nextAvailableLabel
                  ? `Next mock unlocks ${nextAvailableLabel}.`
                  : `Once a week · resets ${upcomingMondayLabel(new Date())}.`
              }
              tone="surface"
              allowanceChip={
                eligibility
                  ? mockUsedThisWeek
                    ? { label: 'Used this week', tone: 'used' }
                    : { label: '1 of 1 left this week', tone: 'available' }
                  : undefined
              }
              disabled={mockUsedThisWeek}
              onStart={() => router.push('/practice/mock-exam')}
            />
          </div>
        </div>

        <div id="r-recent" className="flex flex-col gap-3">
          <RecentSessionsList
            sessions={data.recentSessions}
            onOpenSession={(session) => {
              if (session.href) router.push(session.href);
            }}
          />
        </div>
      </div>

      <PbGuidedTour
        steps={GUIDED_TOURS.review}
        open={tourOpen}
        onClose={() => setTourOpen(false)}
      />
    </PebbleStudentShell>
  );
}
