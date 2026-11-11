'use client';

import type { MockExamEligibility } from '@topsprep/types';
import { PbButton, PebbleStudentShell } from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { fetchMockExamEligibility, startMockExam } from '../../../lib/mock-exam-api';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';

/**
 * Mock Exam overview — the official structure, the rules, and the start action. Attempts are
 * unlimited; an open attempt resumes.
 */
export default function MockExamOverviewPage(): React.JSX.Element {
  const router = useRouter();
  const shellProps = useStudentShellProps('practice');
  const [eligibility, setEligibility] = useState<MockExamEligibility | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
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
      <main className="flex min-w-0 flex-1 flex-col gap-5">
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
              <Stat value={String(structure.durationMinutes)} label="time limit (min)" />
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
          <h2 className="text-[17px] font-bold tracking-[-0.01em] text-pb-ink">Before you start</h2>
          <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-[13px] text-pb-ink">
            <li>The timer starts right away and keeps running even if you leave the page.</li>
            <li>No answers or feedback are shown until you submit — just like the real exam.</li>
            <li>When time runs out, your saved answers are submitted automatically.</li>
            <li>
              Your score is an estimate from Pebble&apos;s own practice items, not a prediction of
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
                variant="green"
                size="lg"
                disabled={availability !== 'available' || starting}
                busy={starting}
                onClick={() => void handleConfirmStart()}
              >
                {starting ? 'Starting…' : 'Start Mock Exam'}
              </PbButton>
            )}
            <PbButton variant="danger" size="lg" onClick={() => router.push('/practice')}>
              I&apos;m not ready yet
            </PbButton>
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

          {availability === 'insufficient-items' ? (
            <p className="mt-3 text-[13px] text-pb-muted">
              The question bank doesn&apos;t have enough items for a full Mock Exam yet.
            </p>
          ) : null}
          {startError ? <p className="mt-3 text-[13px] text-pb-red-600">{startError}</p> : null}
        </section>
      </main>
    </PebbleStudentShell>
  );
}

function Stat({ value, label }: { value: string; label: string }): React.JSX.Element {
  return (
    <div>
      <p className="text-[36px] leading-[1.2] font-extrabold tracking-[-0.01em] text-pb-ink">
        {value}
      </p>
      <p className="text-[12px] text-pb-muted">{label}</p>
    </div>
  );
}
