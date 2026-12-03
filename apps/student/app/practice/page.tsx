'use client';

import {
  AiTokensBar,
  MockExamCooldownChip,
  MockExamIcon,
  PageHeader,
  PbGuidedTour,
  PebbleStudentShell,
  PlaygroundIcon,
  PracticeModeCard,
  PracticeModeCardWide,
  RecentSessionsList,
  ZenIcon,
  useGuidedTour,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { GUIDED_TOURS } from '../../lib/guided-tours.constant';
import { useAiGradingBudget } from '../../lib/hooks/use-ai-grading-budget';
import { useMockExamEligibility } from '../../lib/hooks/use-mock-exam-eligibility';
import { usePracticeAreaOverview } from '../../lib/hooks/use-practice-area-overview';
import { useOpenSimulationSession } from '../../lib/hooks/use-open-simulation-session';
import { useSimulationExams } from '../../lib/hooks/use-simulation-exams';
import { useStudentShellProps } from '../../lib/hooks/use-student-shell';
import { describeOpenAttempt } from '../../lib/simulation-exam';
import { paperSummaryLabel } from '../../lib/simulation-exam-numbers';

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
  const { data: eligibility } = useMockExamEligibility();
  const mockExamCoolingDown = eligibility?.availability === 'cooldown';
  const { data: aiBudget } = useAiGradingBudget();
  const { exams: simulationExams, isLoading: simulationLoading } = useSimulationExams();
  const simulationAvailable = simulationExams.length > 0;
  const { open: openAttempt, prepareResume, startOver } = useOpenSimulationSession();
  const [nowMs] = useState(() => Date.now());
  const attemptLines = openAttempt ? describeOpenAttempt(openAttempt, nowMs) : null;
  const shellProps = useStudentShellProps(ACTIVE_ITEM_ID);
  const [tourOpen, setTourOpen] = useGuidedTour('review', shellProps.identity.email);

  return (
    <PebbleStudentShell {...shellProps} onHelpClick={() => setTourOpen(true)}>
      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <PageHeader title="Review" subtitle="Pick how you want to study today." />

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

        {error ? (
          <p className="text-[12px] text-pb-red-600">
            Couldn&apos;t reach the practice service — showing empty session history below.
          </p>
        ) : null}

        <div className="flex flex-col gap-4 sm:flex-row">
          <div id="r-zen" className="flex-1">
            <PracticeModeCard
              icon={<ZenIcon className="size-9" />}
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
              icon={<MockExamIcon className="size-9" />}
              title="Mock Exam"
              eyebrow="Real TOPCIT simulation"
              description="A full timed run across all four domains. You get an estimated TOPCIT score at the end."
              chips={['75 questions', '150 min', 'Scored']}
              tone="surface"
              onStart={() => router.push('/practice/mock-exam')}
              disabled={mockExamCoolingDown}
              statusChip={
                mockExamCoolingDown && eligibility?.cooldownEndsAt ? (
                  <MockExamCooldownChip cooldownEndsAt={eligibility.cooldownEndsAt} />
                ) : undefined
              }
            />
          </div>
        </div>

        <div id="r-practical">
          <PracticeModeCardWide
            icon={<PlaygroundIcon className="size-9" />}
            title="Practical Playground"
            eyebrow="Design it · Code it · AI-graded"
            description="Work through practical tasks — draw a diagram or write code for a real scenario — and get it graded against a model answer."
            chips={['Critical thinking', 'Diagram & code']}
            tone="surface"
            buttonLabel="Start"
            onStart={() => router.push('/practice/practical')}
          />
        </div>

        <div id="r-simulation">
          <PracticeModeCardWide
            icon={<MockExamIcon className="size-9" />}
            title="TOPCIT Simulation Exam"
            eyebrow="TOPCIT-style paper · Raw points"
            description={
              attemptLines
                ? `You have an attempt in progress: ${[attemptLines.progress, attemptLines.timeLeft]
                    .filter(Boolean)
                    .join(' · ')}.`
                : 'One fixed paper, scored in raw points out of the paper total. Pick whether you see answers after each question or only at the end, and whether the clock runs.'
            }
            chips={[
              simulationExams[0]
                ? paperSummaryLabel(
                    simulationExams[0].numberedQuestionCount,
                    simulationExams[0].totalPoints,
                  )
                : 'Fixed paper',
              'Choose your feedback and timer',
            ]}
            tone="surface"
            buttonLabel={
              openAttempt
                ? attemptLines?.timeUp
                  ? 'View results'
                  : 'Resume attempt'
                : simulationAvailable || simulationLoading
                  ? 'Start'
                  : 'Coming soon'
            }
            disabled={!openAttempt && !simulationAvailable}
            onStart={() => {
              if (openAttempt) {
                prepareResume(openAttempt);
                router.push('/practice/targeted');
              } else {
                router.push('/practice/simulation');
              }
            }}
            secondaryAction={
              openAttempt
                ? {
                    label: 'Start over',
                    onClick: () => {
                      void startOver(openAttempt)
                        .then(() => router.push('/practice/simulation'))
                        .catch(() => undefined);
                    },
                  }
                : undefined
            }
          />
        </div>

        <div
          id="r-recent"
          className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface p-5"
        >
          <RecentSessionsList
            sessions={data.recentSessions}
            onOpenSession={(session) => {
              if (session.href) router.push(session.href);
            }}
            onStartZen={() => router.push('/practice/zen')}
            onStartMockExam={() => router.push('/practice/mock-exam')}
            mockExamDisabled={mockExamCoolingDown}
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
