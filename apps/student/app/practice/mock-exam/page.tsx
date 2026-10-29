'use client';

import type { MockExamEligibility } from '@topsprep/types';
import { Modal, PbButton, PebbleStudentShell } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchMockExamEligibility, startMockExam } from '../../../lib/mock-exam-api';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';

const NEXT_AVAILABLE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  timeZone: 'Asia/Manila',
});

/**
 * Mock Exam overview — the official structure, the rules, and the confirmation gate. Starting
 * asks the student to confirm first (full-length, timed, once a week); the server also refuses a
 * start without that confirmation and enforces the weekly limit itself. An open attempt resumes
 * without asking again.
 */
export default function MockExamOverviewPage(): React.JSX.Element {
  const router = useRouter();
  const shellProps = useStudentShellProps('practice');
  const [eligibility, setEligibility] = useState<MockExamEligibility | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);

  useEffect(() => {
    fetchMockExamEligibility()
      .then(setEligibility)
      .catch((error: unknown) =>
        setLoadError(error instanceof Error ? error.message : 'Could not load the Mock Exam.'),
      );
  }, []);

  async function handleConfirmStart(): Promise<void> {
    setStarting(true);
    setStartError(null);
    try {
      const { attemptId } = await startMockExam();
      router.push(`/practice/mock-exam/${attemptId}`);
    } catch (error) {
      setStartError(error instanceof Error ? error.message : 'Could not start the Mock Exam.');
      setStarting(false);
    }
  }

  const structure = eligibility?.structure;
  const availability = eligibility?.availability;

  return (
    <PebbleStudentShell {...shellProps}>
      <main className="flex min-w-0 flex-1 flex-col gap-5 pt-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-[30px] font-bold tracking-[-0.02em] text-pb-ink">Mock Exam</h1>
          <p className="mt-2.5 text-[13px] text-pb-muted">
            A full-length practice exam on the official TOPCIT structure.
          </p>
        </div>

        {loadError ? <p className="text-[13px] text-pb-red-600">{loadError}</p> : null}

        {structure ? (
          <section className="rounded-[22px] border border-pb-border bg-pb-surface p-5">
            <div className="flex flex-wrap gap-6">
              <Stat value={String(structure.totalItems)} label="questions" />
              <Stat value={`${structure.durationMinutes} min`} label="time limit" />
              <Stat value={String(structure.totalPoints)} label="points" />
            </div>
            <table className="mt-5 w-full text-left text-[13px]">
              <thead className="text-[10px] tracking-[0.16em] text-pb-muted uppercase">
                <tr>
                  <th className="py-2 font-bold">Subject</th>
                  <th className="py-2 text-right font-bold">Questions</th>
                  <th className="py-2 text-right font-bold">Points</th>
                </tr>
              </thead>
              <tbody>
                {structure.subjects.map((subject) => (
                  <tr key={subject.code} className="border-t border-pb-divider">
                    <td className="py-2 text-pb-ink">
                      <span className="font-semibold">{subject.code}</span> · {subject.name}
                    </td>
                    <td className="py-2 text-right text-pb-muted">{subject.itemCount}</td>
                    <td className="py-2 text-right text-pb-muted">{subject.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        <section className="rounded-[22px] border border-pb-border bg-pb-surface p-5">
          <h2 className="text-[15px] font-bold text-pb-ink">Before you start</h2>
          <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[13px] text-pb-ink">
            <li>You can take one Mock Exam per week (Monday to Sunday).</li>
            <li>The timer starts right away and keeps running even if you leave the page.</li>
            <li>No answers or feedback are shown until you submit — just like the real exam.</li>
            <li>When time runs out, your saved answers are submitted automatically.</li>
            <li>
              Your score is an estimate from TOPSPREP&apos;s own practice items, not a prediction of
              your real TOPCIT result.
            </li>
          </ul>

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {availability === 'in-progress' && eligibility?.inProgressAttemptId ? (
              <PbButton
                size="lg"
                onClick={() =>
                  router.push(`/practice/mock-exam/${eligibility.inProgressAttemptId}`)
                }
              >
                Resume Mock Exam
              </PbButton>
            ) : (
              <PbButton
                size="lg"
                disabled={availability !== 'available'}
                onClick={() => setConfirmOpen(true)}
              >
                Start Mock Exam
              </PbButton>
            )}
            {eligibility?.lastResultAttemptId ? (
              <PbButton
                variant="secondary"
                size="lg"
                onClick={() =>
                  router.push(`/practice/mock-exam/${eligibility.lastResultAttemptId}/result`)
                }
              >
                View last result
              </PbButton>
            ) : null}
          </div>

          {availability === 'weekly-limit' && eligibility?.nextAvailableAt ? (
            <p className="mt-3 text-[13px] text-pb-muted">
              You&apos;ve taken this week&apos;s Mock Exam. The next one opens{' '}
              {NEXT_AVAILABLE_FORMATTER.format(new Date(eligibility.nextAvailableAt))}.
            </p>
          ) : null}
          {availability === 'insufficient-items' ? (
            <p className="mt-3 text-[13px] text-pb-muted">
              The question bank doesn&apos;t have enough items for a full Mock Exam yet.
            </p>
          ) : null}
          {startError ? <p className="mt-3 text-[13px] text-pb-red-600">{startError}</p> : null}
        </section>
      </main>

      <Modal open={confirmOpen} onClose={() => (starting ? undefined : setConfirmOpen(false))}>
        <div className="flex max-w-md flex-col gap-4 rounded-[24px] border border-pb-border bg-pb-surface p-7">
          <h2 className="text-[18px] font-bold tracking-[-0.02em] text-pb-ink">
            Are you sure you want to start the Mock Exam?
          </h2>
          <p className="text-[13px] text-pb-muted">
            This replicates the real TOPCIT exam: {structure?.totalItems ?? 75} questions in{' '}
            {structure?.durationMinutes ?? 150} minutes, scored out of{' '}
            {structure?.totalPoints ?? 1000} points. The timer starts as soon as you begin and
            can&apos;t be paused.
          </p>
          <p className="text-[13px] font-semibold text-pb-ink">
            Starting now uses this week&apos;s only Mock Exam attempt.
          </p>
          <div className="flex justify-end gap-2.5">
            <PbButton variant="secondary" disabled={starting} onClick={() => setConfirmOpen(false)}>
              Not yet
            </PbButton>
            <PbButton variant="green" busy={starting} onClick={() => void handleConfirmStart()}>
              {starting ? 'Starting…' : 'Yes, start the exam'}
            </PbButton>
          </div>
        </div>
      </Modal>
    </PebbleStudentShell>
  );
}

function Stat({ value, label }: { value: string; label: string }): React.JSX.Element {
  return (
    <div>
      <p className="text-[22px] font-bold tracking-[-0.02em] text-pb-ink">{value}</p>
      <p className="text-[12px] text-pb-muted">{label}</p>
    </div>
  );
}
