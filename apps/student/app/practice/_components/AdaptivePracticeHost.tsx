'use client';

import {
  AiTokensBar,
  CodePractice,
  DiagramPractice,
  McqPractice,
  PbButton,
  PracticeSessionFrame,
  ShortAnswerPractice,
  type AnswerSaveState,
  type QuestionDotStatus,
  type QuestionReport,
} from '@topsprep/ui';
import { useQuery } from '@tanstack/react-query';
import type {
  LibraryOverview,
  PracticalCodeLanguage,
  PracticeConfig,
  PracticeMcqQuestion,
} from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchLibraryOverview } from '../../../lib/library-api';
import { runScratchCode } from '../../../lib/mock-exam-api';
import {
  SimulationTimeUpError,
  useAdaptivePracticeSession,
  type AdaptivePracticeMode,
  type PracticeSlot,
} from '../../../lib/hooks/use-adaptive-practice-session';
import { useAiGradingBudget } from '../../../lib/hooks/use-ai-grading-budget';
import {
  gradeFeedbackOf,
  gradeScoreOf,
  toFreeTextAnswer,
  toPracticalResult,
} from '../../../lib/practice-routing-api';
import { reportQuestion } from '../../../lib/report-question';
import {
  isAnsweredSlot,
  isSimulationConfig,
  liveScoreDisplay,
  settleExit,
  simulationRemainingSeconds,
  waitUntil,
  withholdsSimulationFeedback,
} from '../../../lib/simulation-exam';

export interface AdaptivePracticeHostProps {
  readonly mode: AdaptivePracticeMode;
  /** Targeted only — the Library Practice setup's `PracticeConfig` (also used for the Study
   *  Plan/dashboard/Progress's single-topic practice picks). */
  readonly config?: PracticeConfig;
  /** Where exiting the session returns to. */
  readonly exitDestination: string;
}

const MODE_LABEL: Record<AdaptivePracticeMode, string> = {
  ZEN: 'Zen Mode',
  TARGETED: 'Practice',
};

/** Typed stand-in while nothing is loaded — every template renders its skeleton/error state
 *  before reading `question`. */
const EMPTY_MCQ_QUESTION: PracticeMcqQuestion = {
  id: '',
  type: 'mcq',
  topic: '',
  isNewTopic: false,
  isTeacherReviewed: false,
  prompt: '',
  options: [],
  correctOptionId: '',
  explanation: '',
  wrongOptionReasons: {},
  reviewer: null,
  context: null,
};

/** Each topic's heading for the question panel: its domain code, domain and section as the trail
 *  ("M1 › Software Development › 1.1 Software Fundamentals"), the topic's own syllabus number and
 *  name combined (`title`, for the sidebar's topic box), and the topic's bare name with no
 *  syllabus code (`name`, for the question heading's topic line). */
function buildTopicHeadings(
  overview: LibraryOverview,
): Map<string, { trail: string; title: string; name: string }> {
  const headings = new Map<string, { trail: string; title: string; name: string }>();
  for (const domain of overview.domains) {
    for (const section of domain.sections) {
      for (const topic of section.subtopics) {
        headings.set(topic.id, {
          trail: `${domain.code} › ${domain.name} › ${section.num} ${section.name}`,
          title: `${topic.num} ${topic.name}`,
          name: topic.name,
        });
      }
    }
  }
  return headings;
}

function saveStateOf(slot: PracticeSlot | undefined): AnswerSaveState {
  if (!slot) return 'idle';
  if (slot.pending) return 'saving';
  return isAnsweredSlot(slot) ? 'saved' : 'idle';
}

/**
 * @description One adaptive Zen/Targeted session on the shared practice templates (MCQ, and the
 * free-text template shared by Short Answer/Description/Critical Thinking). Questions are routed
 * by `progress-sync/` a few at a time as the student moves forward, and every answer is graded
 * server-side: selecting an MCQ option or revealing a free-text answer. Revealing before
 * answering records a miss.
 *
 * Every mode renders inside one `<PracticeSessionFrame>` (header with elapsed time and zoom,
 * question boxes + tracking progress, tools, Previous/Next, End session), kept mounted across
 * questions; the per-type template inside it renders its question content only (`embedded`).
 */
export function AdaptivePracticeHost({
  mode,
  config,
  exitDestination,
}: AdaptivePracticeHostProps): React.JSX.Element {
  const router = useRouter();
  const session = useAdaptivePracticeSession(mode, config);
  const [currentIndex, setCurrentIndex] = useState(0);
  // The newest diagram/code draft per item, written the moment an edit arrives. A diagram canvas
  // hands over its last edit as it unmounts (right as Submit/Next is clicked), which is before
  // React has re-rendered with it — Submit reads here so it always sends the latest answer.
  const latestPracticalDraft = useRef(new Map<string, string>());
  const aiBudgetQuery = useAiGradingBudget();

  const { slots, ensureLookahead } = session;
  const totalQuestions = slots.length;
  const slot = slots[currentIndex];

  // Every mode names the current question's topic. Syllabus practice shows it above the question
  // list; Zen, which mixes the whole syllabus, shows just the topic name under the question
  // heading instead, since it changes from question to question.
  const libraryQuery = useQuery({
    queryKey: ['library-overview'],
    queryFn: ({ signal }) => fetchLibraryOverview(signal),
    staleTime: Infinity,
  });
  const topicHeadings = useMemo(
    () => (libraryQuery.data ? buildTopicHeadings(libraryQuery.data) : null),
    [libraryQuery.data],
  );
  const topicHeading = slot ? (topicHeadings?.get(slot.item.topicId) ?? null) : null;

  // A resumed Simulation Exam opens on its first unanswered question (0 for everything else).
  const openedAtInitialIndex = useRef(false);
  useEffect(() => {
    if (session.status !== 'success' || openedAtInitialIndex.current) return;
    openedAtInitialIndex.current = true;
    setCurrentIndex(session.initialIndex);
  }, [session.status, session.initialIndex]);

  useEffect(() => {
    if (session.status === 'success') ensureLookahead(currentIndex);
  }, [currentIndex, session.status, totalQuestions, ensureLookahead]);

  // Marks the current slot "viewed" the first time it's opened, so a question the student looked
  // at but moved past without answering reads as 'viewed' (grey tile) rather than 'unanswered'.
  useEffect(() => {
    if (session.status === 'success' && slot && !slot.viewed) {
      session.updateSlot(slot.item.id, { viewed: true });
    }
  }, [session, slot, session.updateSlot]);

  function jumpTo(index: number): void {
    setCurrentIndex(Math.max(0, Math.min(totalQuestions - 1, index)));
  }

  const exitingRef = useRef(false);
  const slotsRef = useRef(slots);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);
  const [exitFailed, setExitFailed] = useState(false);

  async function exit(): Promise<void> {
    if (exitingRef.current) return;
    exitingRef.current = true;
    setExitFailed(false);
    // README/Standards §6.18: finishing a Zen/Targeted/Study Area session goes to its Results
    // page, not straight back to where it was launched from — captured before `complete()`
    // clears the hook's own session-id ref.
    const sessionId = session.summary?.id;
    // With feedback at the end the results stay locked until the attempt is completed, so wait
    // for any answer still saving, then for the completion itself, before leaving.
    const mustComplete = withholdsSimulationFeedback(config);
    if (mustComplete) {
      await waitUntil(() => !slotsRef.current.some((entry) => entry.pending), 10_000);
    }
    const outcome = await settleExit(session.complete(), mustComplete);
    if (outcome === 'stay') {
      exitingRef.current = false;
      setExitFailed(true);
      return;
    }
    router.push(sessionId ? `/sessions/${sessionId}/results` : exitDestination);
  }

  // Practice setup's "Time limit" group (TARGETED only) — same countdown pattern as the Mock
  // Exam attempt page, owned here rather than in the session hook since `config` never changes
  // once this host mounts. `timeLimitMin === 0` (the default, and every ZEN session)
  // means no timer at all: `remainingSeconds` stays `null` and `<PracticeZenHeader>` renders no
  // countdown chip.
  const simulation = isSimulationConfig(config);
  const [countdownSeconds, setCountdownSeconds] = useState<number | null>(() =>
    config?.timeLimitMin ? config.timeLimitMin * 60 : null,
  );
  // A Simulation Exam's timer is derived from the server's `startedAt` (so it survives a reload
  // and can't be reset by it); the clock tick only forces a re-render each second.
  const [nowMs, setNowMs] = useState(() => Date.now());
  const remainingSeconds: number | null = simulation
    ? session.summary
      ? simulationRemainingSeconds(session.summary.startedAt, config?.timeLimitMin, nowMs)
      : countdownSeconds
    : countdownSeconds;
  const timeUpHandled = useRef(false);

  useEffect(() => {
    if (!config?.timeLimitMin) return;
    const interval = setInterval(() => {
      if (simulation) setNowMs(Date.now());
      else setCountdownSeconds((seconds) => (seconds === null ? null : Math.max(0, seconds - 1)));
    }, 1000);
    return () => clearInterval(interval);
  }, [config?.timeLimitMin, simulation]);

  // Time's up — exit straight to Results, exactly once.
  useEffect(() => {
    if (remainingSeconds === 0 && !timeUpHandled.current) {
      timeUpHandled.current = true;
      void exit();
    }
  });

  // A Simulation Exam that ran out of time while the page was closed was already submitted on
  // resume — go straight to its results.
  const timeUpSessionId =
    session.error instanceof SimulationTimeUpError ? session.error.sessionId : null;
  useEffect(() => {
    if (timeUpSessionId) router.replace(`/sessions/${timeUpSessionId}/results`);
  }, [timeUpSessionId, router]);

  // Practice setup's "Check answers" group: "At the end" (Standards §6.17) withholds every
  // reveal/correctness affordance for the whole TARGETED attempt — grading still happens
  // immediately on each answer (unchanged below), only the templates' own reveal UI is gated by
  // this flag. Feedback first appears on the Results page, not by returning to this session.
  const revealFeedback = !(mode === 'TARGETED' && config?.check === 'end');

  if (session.status === 'success' && totalQuestions === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-pb-surface-2 bg-[radial-gradient(rgba(53,53,53,0.1)_1px,transparent_1px)] bg-size-[16px_16px] p-6 text-center">
        <div className="flex max-w-[420px] flex-col items-center gap-3 rounded-[24px] border border-pb-border bg-pb-surface px-8 py-9">
          <h1 className="text-[20px] font-bold tracking-[-0.02em] text-pb-ink">
            No practice items here yet
          </h1>
          <p className="text-[13px] leading-relaxed text-pb-muted">
            {mode === 'TARGETED'
              ? "This topic doesn't have published practice items yet. Pick another topic from your Study Plan."
              : 'The question bank is empty right now. Please check back later.'}
          </p>
          <PbButton
            type="button"
            variant="primary"
            size="md"
            onClick={() => void exit()}
            className="mt-2"
          >
            Back
          </PbButton>
        </div>
      </div>
    );
  }

  const status = session.status;
  // Zen's question heading keeps the domain/section trail above "Question N" (e.g. "M1 ›
  // Software Development › 1.1 Software Fundamentals"), falling back to the bare topic name
  // until the syllabus lookup arrives. Targeted's single-topic sessions have no trail to show
  // here (the trail already appears once, above the question list) — only `topicName` below.
  const question =
    slot &&
    (mode === 'ZEN' && topicHeading
      ? { ...slot.question, topic: topicHeading.trail }
      : { ...slot.question, topic: '' });
  // The topic name shown under "Question N", with no syllabus code — Targeted's comes straight
  // off the slot; Zen's comes from the syllabus lookup instead, once loaded.
  const topicName = mode === 'ZEN' ? (topicHeading?.name ?? '') : (slot?.question.topic ?? '');
  const sessionTitle = mode === 'ZEN' ? 'Mixed practice' : (slot?.item.topicName ?? '—');

  // Drives the top bar's per-question dot strip. Correctness only ever shows when feedback is
  // allowed for this attempt (`revealFeedback`) — otherwise every answered question reads as the
  // neutral "ungraded" tone, same as a response grading couldn't produce a right/wrong verdict
  // for, so the dots never leak an answer the student isn't supposed to see yet. Tile color is
  // driven by `pointsAwarded` rather than the binary `isCorrect` — a partially-matched Short
  // Answer or a partial-credit rubric score (Description/Critical Thinking) reads green on any
  // non-zero score, red only when graded 0, so partial credit never reads as a flat miss.
  const questionStatuses: QuestionDotStatus[] = slots.map((entry) => {
    // Saved with its feedback withheld (Simulation Exam, feedback at the end): answered, no verdict.
    if (!entry.result) {
      if (isAnsweredSlot(entry)) return 'ungraded';
      return entry.viewed ? 'viewed' : 'unanswered';
    }
    const { grading } = entry.result;
    if (!revealFeedback || grading.status !== 'graded') return 'ungraded';
    return (grading.pointsAwarded ?? 0) > 0 ? 'correct' : 'wrong';
  });

  // Running total for the sidebar's live score — the numerator only counts points actually
  // graded so far, but the denominator covers every question already seen (`viewed`), not just
  // the answered ones, so it reflects what's in play the moment a question opens. A response the
  // AI rubric failed to grade (Description/Critical Thinking only — `grading.status ===
  // 'ungraded'`) drops out of the denominator too: it never earned a verdict, so it shouldn't
  // silently count against the score like a wrong answer would.
  const scoreEarned = slots.reduce(
    (sum, entry) => sum + (entry.result?.grading.pointsAwarded ?? 0),
    0,
  );
  const scoreMax = slots.reduce((sum, entry) => {
    if (!entry.viewed) return sum;
    if (entry.result?.grading.status === 'ungraded') return sum;
    return sum + entry.item.maxPoints;
  }, 0);

  // A Simulation Exam's sidebar box: no score under feedback at the end (just how many are
  // answered); under feedback after each question, earned points out of the whole paper total.
  const liveScore = simulation
    ? liveScoreDisplay({
        check: config?.check === 'end' ? 'end' : 'each',
        answered: slots.filter((entry) => isAnsweredSlot(entry)).length,
        total: totalQuestions,
        earned: scoreEarned,
        paperTotal:
          session.summary?.paperTotalPoints ??
          slots.reduce((sum, entry) => sum + entry.item.maxPoints, 0),
      })
    : undefined;

  const sharedProps = {
    status,
    error: session.error,
    onRetry: session.retry,
    sessionTitle,
    modeLabel: MODE_LABEL[mode],
    sessionNumber: session.summary?.sessionNumber ?? 1,
    questions: slots.map((entry) => ({ id: entry.question.id, type: entry.question.type })),
    questionStatuses,
    topicName,
    currentMaxPoints: slot?.item.maxPoints ?? 0,
    currentIndex,
    answeredQuestionIds: slots
      .filter((entry) => isAnsweredSlot(entry))
      .map((entry) => entry.item.id),
    flaggedQuestionIds: slots.filter((entry) => entry.flagged).map((entry) => entry.item.id),
    onReportQuestion: slot
      ? (report: QuestionReport) =>
          reportQuestion('Practice', slot.item.id, currentIndex + 1, report)
      : undefined,
    flagged: slot?.flagged ?? false,
    onToggleFlag: () => {
      if (slot) session.updateSlot(slot.item.id, { flagged: !slot.flagged });
    },
    selfAssessment: slot?.selfAssessment ?? null,
    onSelfAssessmentChange: (value: NonNullable<PracticeSlot['selfAssessment']>) => {
      if (slot) session.updateSlot(slot.item.id, { selfAssessment: value });
    },
    onJumpTo: jumpTo,
    onPrevious: () => jumpTo(currentIndex - 1),
    // Moving forward past the last loaded question waits for the look-ahead refill.
    onNext: () => jumpTo(currentIndex + 1),
    onExitConfirmed: () => void exit(),
    remainingSeconds,
    revealFeedback,
    embedded: true,
  };

  return (
    <PracticeSessionFrame
      status={status}
      error={session.error}
      onRetry={session.retry}
      modeLabel={MODE_LABEL[mode]}
      questions={slots.map((entry) => ({
        id: entry.item.id,
        areaCode: entry.item.domainCode,
        areaName: entry.item.domainName,
      }))}
      questionStatuses={questionStatuses}
      flaggedQuestionIds={sharedProps.flaggedQuestionIds}
      currentIndex={currentIndex}
      onJumpTo={jumpTo}
      onPrevious={sharedProps.onPrevious}
      onNext={sharedProps.onNext}
      remainingSeconds={remainingSeconds}
      totalSeconds={config?.timeLimitMin ? config.timeLimitMin * 60 : null}
      onFinishConfirmed={() => void exit()}
      onRunScratchCode={runScratchCode}
      topic={mode === 'ZEN' ? null : topicHeading}
      scoreEarned={scoreEarned}
      scoreMax={scoreMax}
      liveScore={liveScore}
      aiTokensBar={
        aiBudgetQuery.data ? (
          <AiTokensBar
            strip
            remaining={aiBudgetQuery.data.remaining}
            limit={aiBudgetQuery.data.limit}
            percentRemaining={aiBudgetQuery.data.percentRemaining}
            resetsInSeconds={aiBudgetQuery.data.resetsInSeconds}
            available={aiBudgetQuery.data.available}
          />
        ) : null
      }
    >
      {status === 'success' && slot ? renderQuestion() : null}
      {exitFailed ? (
        <div
          role="alert"
          className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-pb-border bg-pb-surface px-5 py-2.5 text-[13px] text-pb-ink"
          style={{ boxShadow: 'var(--pb-shadow-pop)' }}
        >
          <span>We couldn&apos;t submit your attempt. Check your connection and try again.</span>
          <PbButton type="button" size="md" onClick={() => void exit()}>
            Retry
          </PbButton>
        </div>
      ) : null}
    </PracticeSessionFrame>
  );

  /** The current question's template, content only — the frame above owns everything else. */
  function renderQuestion(): React.JSX.Element | null {
    if (!slot) return null;

    if (
      slot &&
      (question?.type === 'short-answer' ||
        question?.type === 'description' ||
        question?.type === 'critical-thinking')
    ) {
      return (
        <ShortAnswerPractice
          {...sharedProps}
          question={question}
          answerValue={slot.draft}
          onAnswerChange={(value) => session.updateSlot(slot.item.id, { draft: value })}
          answerSaveState={saveStateOf(slot)}
          answerLocked={isAnsweredSlot(slot) || slot.pending}
          gradeScore={slot.result ? gradeScoreOf(slot.result) : null}
          gradeFeedback={slot.result ? gradeFeedbackOf(slot.result) : null}
          isCorrect={slot.result ? slot.result.grading.isCorrect : null}
          matchedByIndex={slot.result ? slot.result.grading.matchedByIndex : null}
          onRevealRequested={(answer) => {
            if (isAnsweredSlot(slot) || slot.pending) return;
            // A blank reveal is a peek — recorded as a miss.
            void session
              .grade(slot.item.id, answer.trim() ? toFreeTextAnswer(slot.item, answer) : null)
              .catch(() => undefined);
          }}
        />
      );
    }

    if (question?.type === 'diagram' || question?.type === 'code') {
      const itemId = slot.item.id;
      const practicalProps = {
        submitted: isAnsweredSlot(slot),
        pending: slot.pending,
        result: slot.result ? toPracticalResult(slot.result) : undefined,
        feedbackHidden: !revealFeedback,
        questionNumber: currentIndex + 1,
        topicName,
        maxPoints: slot.item.maxPoints,
        flagged: slot.flagged,
        onToggleFlag: sharedProps.onToggleFlag,
        onReportQuestion: sharedProps.onReportQuestion,
      };
      const handleAnswerChange = (value: string): void => {
        latestPracticalDraft.current.set(itemId, value);
        session.updateSlot(itemId, { draft: value });
      };
      const submitPractical = (): void => {
        if (isAnsweredSlot(slot) || slot.pending) return;
        const draft = latestPracticalDraft.current.get(itemId) ?? slot.draft;
        const language: PracticalCodeLanguage = slot.language ?? 'python';
        void session
          .grade(itemId, toFreeTextAnswer(slot.item, draft, language))
          .catch(() => undefined);
      };
      return question.type === 'diagram' ? (
        <DiagramPractice
          key={itemId}
          {...practicalProps}
          question={question}
          answer={slot.draft}
          onAnswerChange={handleAnswerChange}
          onSubmit={submitPractical}
        />
      ) : (
        <CodePractice
          key={itemId}
          {...practicalProps}
          question={question}
          answer={slot.draft}
          onAnswerChange={handleAnswerChange}
          language={slot.language ?? 'python'}
          onLanguageChange={(language) => session.updateSlot(itemId, { language })}
          onSubmit={submitPractical}
        />
      );
    }

    const mcq = question?.type === 'mcq' ? question : EMPTY_MCQ_QUESTION;
    return (
      <McqPractice
        {...sharedProps}
        question={mcq}
        selectedOptionId={slot?.draft ? slot.draft : null}
        answerSaveState={saveStateOf(slot)}
        onSelectOption={(optionId) => {
          if (!slot || isAnsweredSlot(slot) || slot.pending) return;
          session.updateSlot(slot.item.id, { draft: optionId });
          void session
            .grade(slot.item.id, { type: 'multiple-choice', selectedOptionId: optionId })
            .catch(() => session.updateSlot(slot.item.id, { draft: '' }));
        }}
        onRevealRequested={() => {
          if (!slot || isAnsweredSlot(slot) || slot.pending) return;
          void session.grade(slot.item.id, null).catch(() => undefined);
        }}
      />
    );
  }
}
