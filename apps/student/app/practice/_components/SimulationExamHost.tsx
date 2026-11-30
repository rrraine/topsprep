'use client';

import {
  AiExplanationPanel,
  CheckIcon,
  createFlushRegistry,
  DrawioCanvas,
  EXAM_DEFAULT_ZOOM,
  FreeTextRationalePanel,
  MockExamExitModal,
  MockExamHeader,
  MockExamLayout,
  MockExamLayoutError,
  MockExamLayoutSkeleton,
  MockExamQuestion,
  MockExamSidebar,
  MockExamSubmitModal,
  PbButton,
  PracticalResultPanel,
  subQuestionGradesOf,
  useExamTools,
  XIcon,
  type AnswerSaveState,
  type QuestionReport,
} from '@topsprep/ui';
import type { PracticalCodeLanguage, PracticeConfig } from '@topsprep/types';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  SIMULATION_CHECK_CHIP,
  SIMULATION_EXAM_TITLE,
  SIMULATION_EXIT_DESCRIPTION,
  SIMULATION_EXIT_LABEL,
  SIMULATION_EXIT_TIMED_DESCRIPTION,
  SIMULATION_EXIT_TITLE,
  SIMULATION_FINISH_SAVE_WAIT_MS,
  SIMULATION_SUBMIT_DESCRIPTION,
} from '../../constants/simulation-exam.constant';
import {
  SimulationTimeUpError,
  useAdaptivePracticeSession,
  type PracticeSlot,
} from '../../../lib/hooks/use-adaptive-practice-session';
import { runScratchCode } from '../../../lib/mock-exam-api';
import {
  gradeFeedbackOf,
  gradeScoreOf,
  toFreeTextAnswer,
  toPracticalResult,
} from '../../../lib/practice-routing-api';
import { reportQuestion } from '../../../lib/report-question';
import {
  isAnsweredSlot,
  settleExit,
  simulationRemainingSeconds,
  waitUntil,
  withholdsSimulationFeedback,
} from '../../../lib/simulation-exam';
import {
  answeredIndexSet,
  canSubmitDraft,
  flaggedIndexSet,
  simulationStatusLabel,
  toExamQuestionView,
  toSidebarQuestion,
} from '../../../lib/simulation-exam-view';
import {
  groupByDisplayNumber,
  locateSlot,
  numberIndexSets,
  numberRowTypeLabel,
  openSlotOfNumber,
  partIndexSet,
  partLabel,
  partVerdicts,
  questionProgressLabel,
  resumeTarget,
  stepNumber,
  type NumberedQuestion,
} from '../../../lib/simulation-exam-numbers';
import { splitPartPrompts, withPartPoints } from '../../../lib/simulation-exam-prompt';

const MODEL_DIAGRAM_HEIGHT_PX = 360;

export interface SimulationExamHostProps {
  /** The attempt's config — a Simulation Exam one (`simulationExamId` set). */
  readonly config: PracticeConfig;
  /** Where leaving the exam without submitting returns to. */
  readonly exitDestination: string;
}

function saveStateOf(slot: PracticeSlot): AnswerSaveState {
  if (slot.pending) return 'saving';
  return isAnsweredSlot(slot) ? 'saved' : 'idle';
}

/**
 * @description The TOPCIT Simulation Exam attempt on the Mock Exam's screen: the same
 * `<MockExamLayout />` frame, `<MockExamHeader />`, question card and answer card
 * (`<MockExamQuestion />`), footer and dialogs, with the question list as one flat list in paper
 * order (no M1–M4 grouping) and no module tabs. The engine stays the practice session's
 * (`useAdaptivePracticeSession`): every answer is submitted once — an MCQ on the click, anything
 * else with "Submit answer" — and locked afterwards. With feedback after each question the
 * verdict, model answer and explanation appear under the answer card; with feedback at the end
 * the answer is only saved (the server withholds the rest). The timer counts down from the
 * server's start time and submits at zero; End session submits and opens the results page;
 * leaving through the header keeps the attempt open to resume.
 */
export function SimulationExamHost({
  config,
  exitDestination,
}: SimulationExamHostProps): React.JSX.Element {
  const router = useRouter();
  const session = useAdaptivePracticeSession('TARGETED', config);
  const { slots, ensureLookahead, updateSlot } = session;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [zoomLevel, setZoomLevel] = useState(EXAM_DEFAULT_ZOOM);
  const [exitModalOpen, setExitModalOpen] = useState(false);
  const [submitModalOpen, setSubmitModalOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [finishFailed, setFinishFailed] = useState(false);
  const tools = useExamTools(runScratchCode, ['diagram']);
  // The newest diagram/code draft per item, written the moment an edit arrives — the canvas hands
  // over its last edit as it unmounts, before React re-renders, so Submit reads it from here.
  const latestPracticalDraft = useRef(new Map<string, string>());
  // The diagram canvas registers here so Submit can force out an edit still inside its debounce.
  const [diagramFlush] = useState(createFlushRegistry);

  const totalQuestions = slots.length;
  // `currentIndex` is the paper slot on screen (a part, for a question split into parts); the
  // list, the progress and Previous/Next go by the original TOPCIT question numbers.
  const slot = slots[currentIndex] as PracticeSlot | undefined;
  const check = config.check === 'end' ? 'end' : 'each';
  const showFeedback = check === 'each';
  const groups: NumberedQuestion[] = useMemo(
    () =>
      groupByDisplayNumber(
        slots.map((entry) => ({
          displayNumber: entry.item.displayNumber,
          partNumber: entry.item.partNumber,
          points: entry.item.maxPoints,
        })),
      ),
    [slots],
  );
  const location = locateSlot(groups, currentIndex);
  // The part last viewed on each number (by group index), so coming back reopens it.
  const lastPartByNumber = useRef(new Map<number, number>());
  useEffect(() => {
    lastPartByNumber.current.set(location.groupIndex, location.partIndex);
  }, [location.groupIndex, location.partIndex]);

  // A resumed attempt opens on the first unanswered part of its first unfinished number.
  const openedAtInitialIndex = useRef(false);
  useEffect(() => {
    if (session.status !== 'success' || openedAtInitialIndex.current) return;
    openedAtInitialIndex.current = true;
    const target = resumeTarget(groups, answeredIndexSet(slots));
    setCurrentIndex(groups[target.groupIndex]?.slotIndexes[target.partIndex] ?? 0);
  }, [session.status, groups, slots]);

  useEffect(() => {
    if (session.status === 'success') ensureLookahead(currentIndex);
  }, [currentIndex, session.status, totalQuestions, ensureLookahead]);

  // Every question opened counts as viewed (sent with the completion).
  useEffect(() => {
    if (session.status === 'success' && slot && !slot.viewed) {
      updateSlot(slot.item.id, { viewed: true });
    }
  }, [session.status, slot, updateSlot]);

  // Timer: derived from the server's `startedAt`, so a reload can't reset it; the tick only
  // forces a re-render each second.
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (!config.timeLimitMin) return;
    const interval = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [config.timeLimitMin]);
  const totalSeconds = config.timeLimitMin ? config.timeLimitMin * 60 : 0;
  const remainingSeconds: number | null = !config.timeLimitMin
    ? null
    : session.summary
      ? simulationRemainingSeconds(session.summary.startedAt, config.timeLimitMin, nowMs)
      : totalSeconds;

  const finishingRef = useRef(false);
  const slotsRef = useRef(slots);
  useEffect(() => {
    slotsRef.current = slots;
  }, [slots]);

  /** Submits the attempt and opens its results. With feedback at the end the results stay locked
   *  until the completion lands, so it waits for answers still saving and for the completion. */
  async function finish(): Promise<void> {
    if (finishingRef.current) return;
    finishingRef.current = true;
    setSubmitModalOpen(false);
    setFinishing(true);
    setFinishFailed(false);
    const sessionId = session.summary?.id;
    const mustComplete = withholdsSimulationFeedback(config);
    if (mustComplete) {
      await waitUntil(
        () => !slotsRef.current.some((entry) => entry.pending),
        SIMULATION_FINISH_SAVE_WAIT_MS,
      );
    }
    const outcome = await settleExit(session.complete(), mustComplete);
    if (outcome === 'stay') {
      finishingRef.current = false;
      setFinishing(false);
      setFinishFailed(true);
      return;
    }
    router.push(sessionId ? `/sessions/${sessionId}/results` : exitDestination);
  }

  // Time's up — submit, exactly once.
  const timeUpHandled = useRef(false);
  useEffect(() => {
    if (remainingSeconds === 0 && !timeUpHandled.current) {
      timeUpHandled.current = true;
      void finish();
    }
  });

  // Ran out of time while the page was closed: already submitted on resume — open the results.
  const timeUpSessionId =
    session.error instanceof SimulationTimeUpError ? session.error.sessionId : null;
  useEffect(() => {
    if (timeUpSessionId) router.replace(`/sessions/${timeUpSessionId}/results`);
  }, [timeUpSessionId, router]);

  // One list row per original number: its total points, and "3 parts" for a split number.
  const sidebarQuestions = useMemo(
    () =>
      groups.flatMap((group) => {
        const rows = group.slotIndexes.flatMap((index) => {
          const entry = slots[index];
          return entry ? [toSidebarQuestion(entry.item)] : [];
        });
        const first = rows[0];
        if (!first) return [];
        return [
          {
            id: first.id,
            typeLabel: numberRowTypeLabel(rows.map((row) => row.typeLabel)),
            points: group.points,
          },
        ];
      }),
    [groups, slots],
  );

  if (session.status === 'pending' || timeUpSessionId) return <MockExamLayoutSkeleton />;
  if (session.status === 'error') {
    return <MockExamLayoutError error={session.error} onRetry={session.retry} />;
  }
  if (!slot) {
    return (
      <MockExamLayoutError
        error={new Error('This simulation exam has no questions yet.')}
        onRetry={() => router.push(exitDestination)}
      />
    );
  }
  const current: PracticeSlot = slot;

  const answeredIndexes = answeredIndexSet(slots);
  const flaggedIndexes = flaggedIndexSet(slots);
  const numberSets = numberIndexSets(groups, answeredIndexes, flaggedIndexes);
  // Numbers not fully answered (a partly answered number still has something left).
  const unansweredCount = groups.length - numberSets.complete.size;
  const locked = isAnsweredSlot(current) || current.pending;
  const group = groups[location.groupIndex];
  const multiPart = group !== undefined && group.slotIndexes.length > 1;

  /** Opens an original question number (0-based in the list): the part last viewed on it, else
   *  its first unanswered part. */
  function jumpToNumber(groupIndex: number): void {
    const target = groups[stepNumber(groupIndex, 0, groups.length)];
    if (!target) return;
    setCurrentIndex(
      openSlotOfNumber(
        target,
        answeredIndexes,
        lastPartByNumber.current.get(groups.indexOf(target)),
      ),
    );
  }

  function selectPart(partIndex: number): void {
    const target = group?.slotIndexes[partIndex];
    if (target !== undefined) setCurrentIndex(target);
  }

  function requestFinish(): void {
    if (unansweredCount > 0) {
      setSubmitModalOpen(true);
      return;
    }
    void finish();
  }

  function handleChange(value: string): void {
    if (locked) return;
    if (current.item.content.type === 'multiple-choice') {
      // Picking an option is the answer: it is submitted (and locked) straight away.
      updateSlot(current.item.id, { draft: value });
      void session
        .grade(current.item.id, { type: 'multiple-choice', selectedOptionId: value })
        .catch(() => updateSlot(current.item.id, { draft: '' }));
      return;
    }
    if (current.item.content.type === 'code')
      latestPracticalDraft.current.set(current.item.id, value);
    updateSlot(current.item.id, { draft: value });
  }

  function handleDiagramChange(itemId: string, xml: string): void {
    latestPracticalDraft.current.set(itemId, xml);
    updateSlot(itemId, { draft: xml });
  }

  function submitAnswer(): void {
    if (locked) return;
    diagramFlush.flushAll();
    const content = current.item.content;
    const practical = content.type === 'diagram' || content.type === 'code';
    const draft = practical
      ? (latestPracticalDraft.current.get(current.item.id) ?? current.draft)
      : current.draft;
    if (!canSubmitDraft(current.item, draft)) return;
    const language: PracticalCodeLanguage = current.language ?? 'python';
    void session
      .grade(current.item.id, toFreeTextAnswer(current.item, draft, language))
      .catch(() => undefined);
  }

  // A question in parts shows its shared main question once; each part's `prompt` is then just
  // its own sub-question text.
  const partPrompts = multiPart
    ? splitPartPrompts(group.slotIndexes.map((index) => slots[index]?.item.question ?? ''))
    : null;
  const baseView = toExamQuestionView(current.item);
  const view = partPrompts
    ? {
        ...baseView,
        // The sub-question ends with its own points, "(30 points)", like the paper.
        prompt: withPartPoints(
          partPrompts.statements[location.partIndex] ?? baseView.prompt,
          current.item.maxPoints,
        ),
      }
    : baseView;
  const result = current.result;
  const gradingFailed = result?.grading.status === 'ungraded';
  const exitDescription = config.timeLimitMin
    ? SIMULATION_EXIT_TIMED_DESCRIPTION
    : SIMULATION_EXIT_DESCRIPTION;

  return (
    <MockExamLayout
      header={
        <MockExamHeader
          title={SIMULATION_EXAM_TITLE}
          chipLabel={SIMULATION_CHECK_CHIP[check]}
          exitLabel={SIMULATION_EXIT_LABEL}
          remainingSeconds={remainingSeconds}
          totalSeconds={totalSeconds}
          startedAt={session.summary?.startedAt ?? ''}
          sessionNumber={session.summary?.sessionNumber ?? 1}
          zoomLevel={zoomLevel}
          onZoomChange={setZoomLevel}
          onExit={() => setExitModalOpen(true)}
        />
      }
      sidebar={
        <MockExamSidebar
          questions={sidebarQuestions}
          currentIndex={location.groupIndex}
          answeredIndexes={numberSets.complete}
          partialIndexes={numberSets.partial}
          flaggedIndexes={numberSets.flagged}
          onJumpTo={jumpToNumber}
        />
      }
      areaLabel={`${questionProgressLabel(group?.number ?? currentIndex + 1, groups.length)}${
        multiPart ? ` · ${partLabel(location.partIndex + 1)}` : ''
      }`}
      docks={tools.docks}
      footerTools={tools.buttons}
      currentIndex={location.groupIndex}
      totalQuestions={groups.length}
      onJumpTo={jumpToNumber}
      onFinish={requestFinish}
      finishing={finishing}
      overlays={
        <>
          {tools.popover}

          <MockExamExitModal
            open={exitModalOpen}
            title={SIMULATION_EXIT_TITLE}
            description={exitDescription}
            onClose={() => setExitModalOpen(false)}
            onConfirm={() => {
              setExitModalOpen(false);
              router.push(exitDestination);
            }}
          />

          <MockExamSubmitModal
            open={submitModalOpen}
            onClose={() => setSubmitModalOpen(false)}
            onConfirm={() => void finish()}
            unansweredCount={unansweredCount}
            submitting={finishing}
            description={SIMULATION_SUBMIT_DESCRIPTION}
          />

          {finishFailed ? (
            <div
              role="alert"
              className="fixed bottom-20 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-pb-border bg-pb-surface px-5 py-2.5 text-[13px] text-pb-ink"
              style={{ boxShadow: 'var(--pb-shadow-pop)' }}
            >
              <span>
                We couldn&apos;t submit your attempt. Check your connection and try again.
              </span>
              <PbButton type="button" size="md" onClick={() => void finish()}>
                Retry
              </PbButton>
            </div>
          ) : null}
        </>
      }
    >
      <MockExamQuestion
        // Keyed by number, not part: the Part buttons stay mounted (and focused) while switching;
        // the panel keys the part's own prompt and answer inputs by question itself.
        key={multiPart ? `number-${group.number}` : current.item.id}
        question={view}
        number={group?.number ?? currentIndex + 1}
        parts={
          multiPart
            ? {
                stem: partPrompts?.stem ?? '',
                count: group.slotIndexes.length,
                active: location.partIndex,
                onSelect: selectPart,
                totalPoints: group.points,
                answered: partIndexSet(group, (index) => answeredIndexes.has(index)),
                graded: showFeedback
                  ? partVerdicts(group, (index) => slots[index]?.result?.grading)
                  : null,
              }
            : null
        }
        value={current.draft}
        onChange={handleChange}
        saveState={saveStateOf(current)}
        statusLabel={simulationStatusLabel(current)}
        onDiagramChange={handleDiagramChange}
        registerDiagramFlush={diagramFlush.register}
        language={current.language ?? 'python'}
        onLanguageChange={(language) => updateSlot(current.item.id, { language })}
        flagged={current.flagged}
        onToggleFlag={() => updateSlot(current.item.id, { flagged: !current.flagged })}
        zoomLevel={zoomLevel}
        onReportQuestion={(report: QuestionReport) =>
          reportQuestion('Practice', current.item.id, group?.number ?? currentIndex + 1, report)
        }
        readOnly={locked}
        correctOption={
          showFeedback && result && current.question.type === 'mcq'
            ? current.question.correctOptionId || null
            : null
        }
        subQuestionGrades={
          showFeedback && result && !gradingFailed
            ? subQuestionGradesOf('keyPoints' in current.question ? current.question.keyPoints : [])
            : null
        }
        ungraded={showFeedback && gradingFailed}
        answerFooter={renderAnswerFooter()}
        feedback={renderFeedback()}
      />
    </MockExamLayout>
  );

  /** Under the answer: how this question is answered, and its Submit button until it is. */
  function renderAnswerFooter(): React.JSX.Element | null {
    const content = current.item.content;
    if (isAnsweredSlot(current)) {
      return showFeedback ? null : (
        <p className="text-[12px] text-pb-muted">
          Saved. Your results and explanations appear after you submit the exam.
        </p>
      );
    }
    if (content.type === 'multiple-choice') {
      return (
        <p className="text-[12px] text-pb-muted">
          {current.pending ? 'Saving your answer…' : 'Your answer is final once you pick it.'}
        </p>
      );
    }
    const ready = canSubmitDraft(current.item, current.draft);
    const usesAi =
      content.type === 'description' ||
      content.type === 'critical-thinking' ||
      content.type === 'diagram' ||
      content.type === 'code';
    return (
      <div className="flex flex-wrap items-center justify-end gap-3">
        {usesAi ? (
          <span className="text-[11px] text-pb-muted">Submitting costs your free AI usage.</span>
        ) : null}
        <button
          type="button"
          onClick={submitAnswer}
          disabled={current.pending || (!ready && content.type !== 'diagram')}
          className="h-9 shrink-0 rounded-full border-[1.5px] border-pb-ink bg-pb-ink px-[18px] text-[12px] font-semibold whitespace-nowrap text-pb-surface transition-colors duration-200 hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-35"
        >
          {current.pending ? 'Submitting…' : 'Submit answer'}
        </button>
      </div>
    );
  }

  /** Feedback after each question: the verdict, answer key and explanation, once graded. */
  function renderFeedback(): React.JSX.Element | null {
    if (!showFeedback) return null;
    if (!result) {
      return current.pending && current.item.content.type !== 'multiple-choice' ? (
        <p className="text-[13px] text-pb-muted">Checking your answer…</p>
      ) : null;
    }
    const question = current.question;
    if (question.type === 'mcq') {
      const correct = question.correctOptionId;
      const right = current.draft === correct;
      return (
        <>
          <p className="flex items-start gap-2 text-[13px] text-pb-ink">
            {right ? (
              <CheckIcon className="mt-0.5 size-4 shrink-0 text-pb-green-700" />
            ) : (
              <XIcon className="mt-0.5 size-4 shrink-0 text-pb-red-600" />
            )}
            <span>
              <span className="font-semibold">Correct answer:</span> {correct}
              <span className="ml-2 text-pb-muted">
                {result.grading.pointsAwarded ?? 0} / {result.grading.maxPoints} points
              </span>
            </span>
          </p>
          <AiExplanationPanel
            status="loaded"
            explanation={question.explanation}
            highlightTerms={[correct]}
          />
        </>
      );
    }
    if (question.type === 'diagram' || question.type === 'code') {
      return (
        <>
          <PracticalResultPanel
            result={toPracticalResult(result)}
            explanation={question.explanation}
          />
          {question.type === 'diagram' && question.modelDiagramXml ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">
                Model diagram
              </p>
              <div className="overflow-hidden rounded-[14px] border border-pb-border">
                <DrawioCanvas
                  value={question.modelDiagramXml}
                  kind={question.practicalKind}
                  onChange={() => undefined}
                  readOnly
                  height={MODEL_DIAGRAM_HEIGHT_PX}
                />
              </div>
            </div>
          ) : null}
          {question.type === 'code' && question.modelAnswer ? (
            <div className="flex flex-col gap-1.5">
              <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">
                Model answer
              </p>
              <pre className="overflow-auto rounded-[14px] border border-pb-border bg-pb-surface-2 p-3.5 font-mono text-[12px] leading-[1.5] text-pb-ink">
                {question.modelAnswer}
              </pre>
            </div>
          ) : null}
        </>
      );
    }
    return (
      <FreeTextRationalePanel
        question={question}
        gradeScore={gradeScoreOf(result)}
        gradeFeedback={gradeFeedbackOf(result)}
        selfAssessment={null}
        onSelfAssessmentChange={() => undefined}
        explainStatus="loaded"
        explanation={question.explanation}
      />
    );
  }
}
