'use client';

import type { MockExamEligibility } from '@topsprep/types';
import { AppSidebar, DEFAULT_STUDENT_NAV_GROUPS, Modal, PageContentSkeleton } from '@topsprep/ui';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import {
  clearSessionCookie,
  deriveSidebarIdentity,
  getSessionIdentity,
} from '@topsprep/ui/session';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { logout } from '../../../lib/auth-api';
import { fetchMockExamEligibility, startMockExam } from '../../../lib/mock-exam-api';
import { STUDENT_NAV_ROUTES } from '../../constants/dashboard.constant';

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
  const sidebarIdentity = deriveSidebarIdentity(getSessionIdentity(), 'Student');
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

  const structure = eligibility?.structure;
  const availability = eligibility?.availability;

  return (
    <div className="flex min-h-screen w-full">
      <AppSidebar
        role="student"
        navGroups={DEFAULT_STUDENT_NAV_GROUPS}
        activeItemId="practice"
        onNavigate={handleNavigate}
        onProfileClick={() => router.push('/profile')}
        onLogoutClick={handleLogoutClick}
        user={{ ...sidebarIdentity, subtitle: '' }}
      />

      <main className="flex min-w-0 flex-1 flex-col gap-5 bg-cream p-4 pt-16 sm:p-6 lg:pt-6">
        <div className="flex flex-col gap-1">
          <h1 className="font-heading text-2xl font-bold text-[#101828]">Mock Exam</h1>
          <p className="text-sm text-[#6a7282]">
            A full-length practice exam on the official TOPCIT structure.
          </p>
        </div>

        {eligibility === null && !loadError ? <PageContentSkeleton includeHeader={false} /> : null}
        {loadError ? <p className="text-sm text-[#b42318]">{loadError}</p> : null}

        {structure ? (
          <section className="rounded-2xl border border-[#e8e4df] bg-white p-5">
            <div className="flex flex-wrap gap-6">
              <Stat value={String(structure.totalItems)} label="questions" />
              <Stat value={`${structure.durationMinutes} min`} label="time limit" />
              <Stat value={String(structure.totalPoints)} label="points" />
            </div>
            <table className="mt-5 w-full text-left text-sm">
              <thead className="text-[10px] tracking-[0.16em] text-[#99a1af] uppercase">
                <tr>
                  <th className="py-2 font-bold">Subject</th>
                  <th className="py-2 text-right font-bold">Questions</th>
                  <th className="py-2 text-right font-bold">Points</th>
                </tr>
              </thead>
              <tbody>
                {structure.subjects.map((subject) => (
                  <tr key={subject.code} className="border-t border-[#f3f4f6]">
                    <td className="py-2 text-[#101828]">
                      <span className="font-semibold">{subject.code}</span> · {subject.name}
                    </td>
                    <td className="py-2 text-right text-[#364153]">{subject.itemCount}</td>
                    <td className="py-2 text-right text-[#364153]">{subject.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        ) : null}

        {eligibility || loadError ? (
          <section className="rounded-2xl border border-[#e8e4df] bg-white p-5">
            <h2 className="text-sm font-bold text-[#101828]">Before you start</h2>
            <ul className="mt-3 flex list-disc flex-col gap-1.5 pl-5 text-sm text-[#4a5565]">
              <li>You can take one Mock Exam per week (Monday to Sunday).</li>
              <li>The timer starts right away and keeps running even if you leave the page.</li>
              <li>No answers or feedback are shown until you submit — just like the real exam.</li>
              <li>When time runs out, your saved answers are submitted automatically.</li>
              <li>
                Your score is an estimate from TOPSPREP&apos;s own practice items, not a prediction
                of your real TOPCIT result.
              </li>
            </ul>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              {availability === 'in-progress' && eligibility?.inProgressAttemptId ? (
                <button
                  type="button"
                  onClick={() =>
                    router.push(`/practice/mock-exam/${eligibility.inProgressAttemptId}`)
                  }
                  className="h-11 rounded-full bg-gold px-6 text-sm font-semibold text-[#101828] hover:bg-gold/90"
                >
                  Resume Mock Exam
                </button>
              ) : (
                <button
                  type="button"
                  disabled={availability !== 'available'}
                  onClick={() => setConfirmOpen(true)}
                  className="h-11 rounded-full bg-gold px-6 text-sm font-semibold text-[#101828] hover:bg-gold/90 disabled:cursor-not-allowed disabled:bg-[#f3f4f6] disabled:text-[#99a1af]"
                >
                  Start Mock Exam
                </button>
              )}
              {eligibility?.lastResultAttemptId ? (
                <button
                  type="button"
                  onClick={() =>
                    router.push(`/practice/mock-exam/${eligibility.lastResultAttemptId}/result`)
                  }
                  className="h-11 rounded-full border border-[#e5e7eb] px-5 text-sm font-semibold text-[#364153] hover:bg-[#f9fafb]"
                >
                  View last result
                </button>
              ) : null}
            </div>

            {availability === 'weekly-limit' && eligibility?.nextAvailableAt ? (
              <p className="mt-3 text-sm text-[#6a7282]">
                You&apos;ve taken this week&apos;s Mock Exam. The next one opens{' '}
                {NEXT_AVAILABLE_FORMATTER.format(new Date(eligibility.nextAvailableAt))}.
              </p>
            ) : null}
            {availability === 'insufficient-items' ? (
              <p className="mt-3 text-sm text-[#6a7282]">
                The question bank doesn&apos;t have enough items for a full Mock Exam yet.
              </p>
            ) : null}
            {startError ? <p className="mt-3 text-sm text-[#b42318]">{startError}</p> : null}
          </section>
        ) : null}
      </main>

      <Modal
        open={confirmOpen}
        onClose={() => (starting ? undefined : setConfirmOpen(false))}
        panelClassName="w-full max-w-md rounded-2xl bg-white shadow-2xl"
      >
        <div className="flex max-w-md flex-col gap-4 p-6">
          <h2 className="font-heading text-lg font-bold text-[#101828]">
            Are you sure you want to start the Mock Exam?
          </h2>
          <p className="text-sm text-[#4a5565]">
            This replicates the real TOPCIT exam: {structure?.totalItems ?? 75} questions in{' '}
            {structure?.durationMinutes ?? 150} minutes, scored out of{' '}
            {structure?.totalPoints ?? 1000} points. The timer starts as soon as you begin and
            can&apos;t be paused.
          </p>
          <p className="text-sm font-semibold text-[#101828]">
            Starting now uses this week&apos;s only Mock Exam attempt.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={starting}
              onClick={() => setConfirmOpen(false)}
              className="h-10 rounded-full border border-[#e5e7eb] px-4 text-sm font-semibold text-[#364153]"
            >
              Not yet
            </button>
            <button
              type="button"
              disabled={starting}
              onClick={() => void handleConfirmStart()}
              className="h-10 rounded-full bg-gold px-4 text-sm font-semibold text-[#101828] disabled:opacity-60"
            >
              {starting ? 'Starting…' : 'Yes, start the exam'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }): React.JSX.Element {
  return (
    <div>
      <p className="font-heading text-2xl font-bold text-[#101828]">{value}</p>
      <p className="text-xs text-[#6a7282]">{label}</p>
    </div>
  );
}
