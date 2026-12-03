'use client';

import {
  PbButton,
  PbChoiceGridCell,
  PbIconButton,
  PbRadioCard,
  PebbleStudentShell,
  PlayIcon,
} from '@topsprep/ui';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import { storageKey, writeStoredSessionId } from '../../../lib/hooks/use-adaptive-practice-session';
import { useOpenSimulationSession } from '../../../lib/hooks/use-open-simulation-session';
import { useSimulationExams } from '../../../lib/hooks/use-simulation-exams';
import { useStudentShellProps } from '../../../lib/hooks/use-student-shell';
import { StartPracticeSessionError, startPracticeSession } from '../../../lib/practice-session-api';
import {
  DEFAULT_SIMULATION_OPTIONS,
  SIMULATION_TIME_LIMIT_OPTIONS,
  buildSimulationConfig,
  describeOpenAttempt,
  type SimulationOptions,
} from '../../../lib/simulation-exam';
import { writePendingTargetedConfig } from '../../../lib/targeted-practice-config';
import { paperSummaryLabel } from '../../../lib/simulation-exam-numbers';

/** Compact sizes, same as the Library's Practice setup page. */
const CELL_CLASS = 'h-10! text-[13px]!';
const RADIO_CARD_CLASS = 'py-3!';

/**
 * @description Options screen for the TOPCIT Simulation Exam: shows the fixed paper (name,
 * number of questions, total points), lets the student pick when feedback appears and the time
 * limit, then starts a TARGETED session scoped to the paper and hands it to `/practice/targeted`
 * (the same session host Practical Playground uses). A ref guard keeps a double click from
 * creating two sessions. Raw points only — nothing here compares the student with anyone.
 */
export default function SimulationExamOptionsPage(): React.JSX.Element | null {
  const router = useRouter();
  const shellProps = useStudentShellProps('practice');
  const { exams, isLoading, error } = useSimulationExams();
  const {
    open: openAttempt,
    isLoading: openLoading,
    refresh: refreshOpenAttempt,
    prepareResume,
    startOver,
  } = useOpenSimulationSession();
  const [nowMs] = useState(() => Date.now());
  const [startingOver, setStartingOver] = useState(false);
  const [options, setOptions] = useState<SimulationOptions>(DEFAULT_SIMULATION_OPTIONS);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  const startingRef = useRef(false);

  const exam = exams[0];

  async function handleStartOver(): Promise<void> {
    if (!openAttempt || startingOver) return;
    setStartingOver(true);
    setStartError(null);
    try {
      await startOver(openAttempt);
    } catch {
      setStartError("Couldn't discard your attempt. Try again in a moment.");
    } finally {
      setStartingOver(false);
    }
  }

  async function handleStart(): Promise<void> {
    if (!exam || startingRef.current) return;
    startingRef.current = true;
    setStarting(true);
    setStartError(null);
    const config = buildSimulationConfig(exam.id, options, exam.itemCount);
    try {
      // Always a fresh attempt: the id is stored under the targeted key so `/practice/targeted`
      // opens it (and a reload resumes it instead of starting another).
      const started = await startPracticeSession('TARGETED', config);
      writeStoredSessionId(storageKey('TARGETED', config), started.id);
      writePendingTargetedConfig(config);
      router.replace('/practice/targeted');
    } catch (caught: unknown) {
      startingRef.current = false;
      setStarting(false);
      if (caught instanceof StartPracticeSessionError && caught.status === 409) {
        // An attempt is already open (another tab, or a lost resume): offer Resume / Start over.
        await refreshOpenAttempt();
        return;
      }
      setStartError(
        caught instanceof StartPracticeSessionError && caught.status === 400
          ? 'The simulation exam is not available right now.'
          : "Couldn't start the simulation exam. Try again in a moment.",
      );
    }
  }

  if (isLoading || openLoading || error || (!exam && !openAttempt)) {
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          {isLoading ? (
            <p role="status" className="text-[15px] font-bold text-pb-ink">
              Loading the simulation exam…
            </p>
          ) : (
            <>
              <p className="text-[15px] font-bold text-pb-ink">
                {error
                  ? "Couldn't load the simulation exam."
                  : 'The simulation exam is not available yet.'}
              </p>
              <p className="max-w-sm text-[12px] text-pb-muted">
                {error
                  ? 'Something went wrong on our side. Try again in a moment.'
                  : 'It will appear on the Review page once the paper is ready.'}
              </p>
              <PbButton variant="secondary" onClick={() => router.push('/practice')}>
                Back to Review
              </PbButton>
            </>
          )}
        </div>
      </PebbleStudentShell>
    );
  }

  // An attempt already in progress: the student must choose Resume or Start over before the
  // options appear — a fresh start never silently closes it.
  if (openAttempt) {
    const lines = describeOpenAttempt(openAttempt, nowMs);
    return (
      <PebbleStudentShell {...shellProps}>
        <div className="mx-auto flex max-w-[640px] flex-col gap-4 pb-24">
          <h1 className="text-[24px] font-bold tracking-[-0.02em] text-pb-ink">
            {exam?.name ?? 'TOPCIT Simulation Exam'}
          </h1>
          <div className="flex flex-col gap-3 rounded-[22px] border border-pb-border bg-pb-surface p-5">
            <h2 className="text-[16px] font-bold text-pb-ink">You have an attempt in progress</h2>
            <p className="text-[13px] text-pb-muted">
              {[lines.progress, lines.timeLeft].filter(Boolean).join(' · ')}
            </p>
            <p className="text-[12px] text-pb-muted">
              {lines.timeUp
                ? 'Time ran out. Open it to submit and see your results.'
                : 'Resume to pick up at your first unanswered question, or start over to discard it and begin a new attempt.'}
            </p>
            {startError ? (
              <p role="alert" className="text-[12px] text-pb-red-600">
                {startError}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2">
              <PbButton
                size="lg"
                iconLeft={<PlayIcon className="size-4" />}
                onClick={() => {
                  prepareResume(openAttempt);
                  router.replace('/practice/targeted');
                }}
              >
                {lines.timeUp ? 'View results' : 'Resume attempt'}
              </PbButton>
              <PbButton
                size="lg"
                variant="secondary"
                disabled={startingOver}
                onClick={() => void handleStartOver()}
              >
                {startingOver ? 'Discarding…' : 'Start over'}
              </PbButton>
            </div>
          </div>
        </div>
      </PebbleStudentShell>
    );
  }

  if (!exam) return null;

  const checkLabel =
    options.check === 'each' ? 'Answers after each question' : 'Answers at the end';
  const timeLabel = options.timeLimitMin === 0 ? 'No time limit' : `${options.timeLimitMin} min`;

  return (
    <PebbleStudentShell {...shellProps}>
      <div className="mx-auto flex max-w-[880px] flex-col gap-4 pb-24">
        <div className="flex items-start gap-3">
          <PbIconButton aria-label="Back to Review" onClick={() => router.push('/practice')}>
            <svg viewBox="0 0 24 24" className="size-3.5">
              <path
                d="M15 5l-7 7 7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </PbIconButton>
          <div className="pt-1.5">
            <h1 className="text-[24px] font-bold tracking-[-0.02em] text-pb-ink">{exam.name}</h1>
            <p className="mt-0.5 text-[13px] text-pb-muted">
              {paperSummaryLabel(exam.numberedQuestionCount, exam.totalPoints)} in total
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-[18px] rounded-[22px] border border-pb-border bg-pb-surface p-5">
          <section>
            <h2 className="text-[14px] font-bold text-pb-ink">Feedback</h2>
            <div
              role="radiogroup"
              aria-label="Feedback"
              className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-2"
            >
              <PbRadioCard
                className={RADIO_CARD_CLASS}
                selected={options.check === 'each'}
                onClick={() => setOptions((prev) => ({ ...prev, check: 'each' }))}
                title="After each question"
                description="See the answer and explanation right away, like Zen Mode."
              />
              <PbRadioCard
                className={RADIO_CARD_CLASS}
                selected={options.check === 'end'}
                onClick={() => setOptions((prev) => ({ ...prev, check: 'end' }))}
                title="At the end"
                description="Answer everything first. Your results and explanations appear only after you submit."
              />
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-pb-ink">Time</h2>
            <div
              role="group"
              aria-label="Time limit"
              className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(104px,1fr))] gap-2"
            >
              {SIMULATION_TIME_LIMIT_OPTIONS.map((option) => (
                <PbChoiceGridCell
                  className={CELL_CLASS}
                  key={option}
                  selected={options.timeLimitMin === option}
                  onClick={() => setOptions((prev) => ({ ...prev, timeLimitMin: option }))}
                >
                  {option === 0 ? 'No time limit' : `${option} min`}
                </PbChoiceGridCell>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-pb-muted">
              With a time limit, the attempt is submitted automatically when time runs out.
            </p>
          </section>

          {startError ? (
            <p role="alert" className="text-[12px] text-pb-red-600">
              {startError}
            </p>
          ) : null}
        </div>

        <div className="fixed bottom-4 left-1/2 z-[2] w-[min(880px,calc(100vw-64px))] -translate-x-1/2">
          <div
            className="flex items-center justify-between gap-4 rounded-full border border-pb-border bg-pb-surface p-2.5 pl-[22px]"
            style={{ boxShadow: 'var(--pb-shadow-pop)' }}
          >
            <span className="text-[13px] font-semibold text-pb-ink">
              {exam.numberedQuestionCount} questions · {timeLabel} · {checkLabel}
            </span>
            <PbButton
              size="lg"
              onClick={() => void handleStart()}
              disabled={starting}
              iconLeft={<PlayIcon className="size-4" />}
            >
              {starting ? 'Starting…' : 'Start exam'}
            </PbButton>
          </div>
        </div>
      </div>
    </PebbleStudentShell>
  );
}
