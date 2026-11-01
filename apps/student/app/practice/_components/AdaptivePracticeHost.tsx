'use client';

import {
  DiagrammingPractice,
  McqPractice,
  PbButton,
  PracticeSessionFrame,
  ProgrammingPractice,
  ShortAnswerPractice,
  type AnswerSaveState,
  type QuestionDotStatus,
  type QuestionReport,
} from '@topsprep/ui';
import { useQuery } from '@tanstack/react-query';
import type { LibraryOverview, PracticeConfig, PracticeMcqQuestion } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { explainItem } from '../../../lib/explain-item-api';
import { fetchLibraryOverview } from '../../../lib/library-api';
import { runScratchCode } from '../../../lib/mock-exam-api';
import {
  useAdaptivePracticeSession,
  type AdaptivePracticeMode,
  type PracticeSlot,
} from '../../../lib/hooks/use-adaptive-practice-session';
import { gradeSummaryOf, toFreeTextAnswer } from '../../../lib/practice-routing-api';
import { reportQuestion } from '../../../lib/report-question';

export interface AdaptivePracticeHostProps {
  readonly mode: AdaptivePracticeMode;
  /** Study Area only. */
  readonly topicId: string | null;
  /** Targeted only — the Library Practice setup's `PracticeConfig`. */
  readonly config?: PracticeConfig;
  /** Where exiting the session returns to. */
  readonly exitDestination: string;
}

const MODE_LABEL: Record<AdaptivePracticeMode, string> = {
  ZEN: 'Zen Mode',
  STUDY_AREA: 'Study Area',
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
  referenceLessonUrl: null,
  context: null,
};

/** Each topic's heading for the question panel: its domain code, domain and section as the trail
 *  ("M1 › Software Development › 1.1 Software Fundamentals"), then the topic's own syllabus
 *  number and name. */
function buildTopicHeadings(
  overview: LibraryOverview,
): Map<string, { trail: string; title: string }> {
  const headings = new Map<string, { trail: string; title: string }>();
  for (const domain of overview.domains) {
    for (const section of domain.sections) {
      for (const topic of section.subtopics) {
        headings.set(topic.id, {
          trail: `${domain.code} › ${domain.name} › ${section.num} ${section.name}`,
          title: `${topic.num} ${topic.name}`,
        });
      }
    }
  }
  return headings;
}

function saveStateOf(slot: PracticeSlot | undefined): AnswerSaveState {
  if (!slot) return 'idle';
  if (slot.pending) return 'saving';
  return slot.result ? 'saved' : 'idle';
}

/**
 * @description One adaptive Study Area/Zen session on the shared practice templates (MCQ, Short
 * Answer — also used for Description and Case Analysis free text — Diagramming, Programming).
 * Questions are routed by `progress-sync/` a few at a time as the student moves forward, and
 * every answer is graded server-side: selecting an MCQ option, revealing a Short Answer,
 * marking a diagram done, or submitting code. Revealing before answering records a miss.
 *
 * Every mode renders inside one `<PracticeSessionFrame>` (header with elapsed time and zoom,
 * question boxes + tracking progress, tools, Previous/Next, Finish session), kept mounted across
 * questions; the per-type template inside it renders its question content only (`embedded`).
 */
export function AdaptivePracticeHost({
  mode,
  topicId,
  config,
  exitDestination,
}: AdaptivePracticeHostProps): React.JSX.Element {
  const router = useRouter();
  const session = useAdaptivePracticeSession(mode, topicId, config);
  const [currentIndex, setCurrentIndex] = useState(0);

  const { slots, ensureLookahead } = session;
  const totalQuestions = slots.length;
  const slot = slots[currentIndex];

  // Every mode names the current question's topic. Syllabus practice shows it above the question
  // list; Zen, which mixes the whole syllabus, shows the full path at the top of the question
  // itself instead, since it changes from question to question.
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

  useEffect(() => {
    if (session.status === 'success') ensureLookahead(currentIndex);
  }, [currentIndex, session.status, totalQuestions, ensureLookahead]);

  function jumpTo(index: number): void {
    setCurrentIndex(Math.max(0, Math.min(totalQuestions - 1, index)));
  }

  function exit(): void {
    // README/Standards §6.18: finishing a Zen/Targeted/Study Area session goes to its Results
    // page, not straight back to where it was launched from — captured before `complete()`
    // clears the hook's own session-id ref.
    const sessionId = session.summary?.id;
    session.complete();
    router.push(sessionId ? `/sessions/${sessionId}/results` : exitDestination);
  }

  // Practice setup's "Time limit" group (TARGETED only) — same countdown pattern as the Mock
  // Exam attempt page, owned here rather than in the session hook since `config` never changes
  // once this host mounts. `timeLimitMin === 0` (the default, and every ZEN/STUDY_AREA session)
  // means no timer at all: `remainingSeconds` stays `null` and `<PracticeZenHeader>` renders no
  // countdown chip.
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(() =>
    config?.timeLimitMin ? config.timeLimitMin * 60 : null,
  );
  const timeUpHandled = useRef(false);

  useEffect(() => {
    if (!config?.timeLimitMin) return;
    const interval = setInterval(() => {
      setRemainingSeconds((seconds) => (seconds === null ? null : Math.max(0, seconds - 1)));
    }, 1000);
    return () => clearInterval(interval);
  }, [config?.timeLimitMin]);

  // Time's up — exit straight to Results, exactly once.
  useEffect(() => {
    if (remainingSeconds === 0 && !timeUpHandled.current) {
      timeUpHandled.current = true;
      exit();
    }
  });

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
            {mode === 'STUDY_AREA'
              ? "This topic doesn't have published practice items yet. Pick another topic from your Study Plan."
              : 'The question bank is empty right now. Please check back later.'}
          </p>
          <PbButton type="button" variant="primary" size="md" onClick={exit} className="mt-2">
            Back
          </PbButton>
        </div>
      </div>
    );
  }

  const status = session.status;
  // Zen's question heading: "M1 › Software Development › 1.1 Software Fundamentals › 1.1.1 …",
  // falling back to the bare topic name until the syllabus lookup arrives.
  const question =
    mode === 'ZEN' && slot && topicHeading
      ? { ...slot.question, topic: `${topicHeading.trail} › ${topicHeading.title}` }
      : slot?.question;
  const sessionTitle =
    session.summary?.topicName ??
    (mode === 'ZEN' ? 'Mixed practice' : (slot?.item.topicName ?? '—'));

  // Drives the top bar's per-question dot strip. Correctness only ever shows when feedback is
  // allowed for this attempt (`revealFeedback`) — otherwise every answered question reads as the
  // neutral "ungraded" tone, same as a response grading couldn't produce a right/wrong verdict
  // for, so the dots never leak an answer the student isn't supposed to see yet.
  const questionStatuses: QuestionDotStatus[] = slots.map((entry) => {
    if (!entry.result) return 'unanswered';
    const isCorrect = entry.result.grading.isCorrect;
    if (!revealFeedback || isCorrect === null) return 'ungraded';
    return isCorrect ? 'correct' : 'wrong';
  });

  const sharedProps = {
    status,
    error: session.error,
    onRetry: session.retry,
    sessionTitle,
    modeLabel: MODE_LABEL[mode],
    sessionNumber: session.summary?.sessionNumber ?? 1,
    questions: slots.map((entry) => ({ id: entry.question.id, type: entry.question.type })),
    questionStatuses,
    currentMaxPoints: slot?.item.maxPoints ?? 0,
    currentIndex,
    answeredQuestionIds: slots.filter((entry) => entry.result).map((entry) => entry.item.id),
    flaggedQuestionIds: slots.filter((entry) => entry.flagged).map((entry) => entry.item.id),
    notesValue: slot?.notes ?? '',
    onNotesChange: (value: string) => {
      if (slot) session.updateSlot(slot.item.id, { notes: value });
    },
    onReportQuestion: slot
      ? (report: QuestionReport) =>
          reportQuestion('Practice', slot.item.id, currentIndex + 1, report)
      : undefined,
    notesSaveState: 'idle' as AnswerSaveState,
    flagged: slot?.flagged ?? false,
    onToggleFlag: () => {
      if (slot) session.updateSlot(slot.item.id, { flagged: !slot.flagged });
    },
    selfAssessment: slot?.selfAssessment ?? null,
    onSelfAssessmentChange: (value: NonNullable<PracticeSlot['selfAssessment']>) => {
      if (slot) session.updateSlot(slot.item.id, { selfAssessment: value });
    },
    onExplainAnswer: explainItem,
    onJumpTo: jumpTo,
    onPrevious: () => jumpTo(currentIndex - 1),
    // Moving forward past the last loaded question waits for the look-ahead refill.
    onNext: () => jumpTo(currentIndex + 1),
    onExitConfirmed: exit,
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
      sessionNumber={session.summary?.sessionNumber ?? 1}
      instantFeedback={revealFeedback}
      questions={slots.map((entry) => ({
        id: entry.item.id,
        areaCode: entry.item.areaCode,
        areaName: entry.item.areaName,
      }))}
      questionStatuses={questionStatuses}
      flaggedQuestionIds={sharedProps.flaggedQuestionIds}
      currentIndex={currentIndex}
      onJumpTo={jumpTo}
      onPrevious={sharedProps.onPrevious}
      onNext={sharedProps.onNext}
      remainingSeconds={remainingSeconds}
      totalSeconds={config?.timeLimitMin ? config.timeLimitMin * 60 : null}
      onFinishConfirmed={exit}
      onRunScratchCode={runScratchCode}
      wide={question?.type === 'programming' || question?.type === 'diagramming'}
      topic={mode === 'ZEN' ? null : topicHeading}
    >
      {status === 'success' && slot ? renderQuestion() : null}
    </PracticeSessionFrame>
  );

  /** The current question's template, content only — the frame above owns everything else. */
  function renderQuestion(): React.JSX.Element | null {
    if (!slot) return null;

    if (slot && question?.type === 'short-answer') {
      return (
        <ShortAnswerPractice
          {...sharedProps}
          question={question}
          answerValue={slot.draft}
          onAnswerChange={(value) => session.updateSlot(slot.item.id, { draft: value })}
          answerSaveState={saveStateOf(slot)}
          answerLocked={slot.result !== null || slot.pending}
          gradeSummary={slot.result ? gradeSummaryOf(slot.result) : null}
          onRevealRequested={(answer) => {
            if (slot.result || slot.pending) return;
            // A blank reveal is a peek — recorded as a miss.
            void session
              .grade(slot.item.id, answer.trim() ? toFreeTextAnswer(slot.item, answer) : null)
              .catch(() => undefined);
          }}
        />
      );
    }

    if (slot && question?.type === 'diagramming') {
      return (
        <DiagrammingPractice
          {...sharedProps}
          question={question}
          diagramXml={slot.diagramXml}
          onDiagramChange={(xml) => session.updateSlot(slot.item.id, { diagramXml: xml })}
          markedAsDone={slot.result !== null}
          markAsDoneSaveState={saveStateOf(slot)}
          onToggleMarkedAsDone={() => {
            if (slot.result || slot.pending) return;
            if (!slot.diagramXml) {
              void session.grade(slot.item.id, null).catch(() => undefined);
              return;
            }
            void session
              .grade(slot.item.id, {
                type: 'performance',
                subtype: 'UML_DIAGRAM',
                diagramXml: slot.diagramXml,
              })
              .catch(() => undefined);
          }}
        />
      );
    }

    if (slot && question?.type === 'programming') {
      return (
        <ProgrammingPractice
          {...sharedProps}
          question={question}
          code={slot.draft}
          onCodeChange={(value) => session.updateSlot(slot.item.id, { draft: value })}
          codeSaveState={saveStateOf(slot)}
          runCode={(itemId, language, source) => session.runSampleCode(itemId, language, source)}
          submitCode={async (itemId, language, source) => {
            if (slot.result) return;
            await session.grade(itemId, {
              type: 'performance',
              subtype: 'CODING',
              language,
              sourceCode: source,
            });
          }}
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
          if (!slot || slot.result || slot.pending) return;
          session.updateSlot(slot.item.id, { draft: optionId });
          void session
            .grade(slot.item.id, { type: 'multiple-choice', selectedOptionId: optionId })
            .catch(() => session.updateSlot(slot.item.id, { draft: '' }));
        }}
        onRevealRequested={() => {
          if (!slot || slot.result || slot.pending) return;
          void session.grade(slot.item.id, null).catch(() => undefined);
        }}
      />
    );
  }
}
