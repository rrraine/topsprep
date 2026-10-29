'use client';

import type { PracticeItemAnswer, PracticeQuestion } from '@topsprep/types';
import {
  DiagrammingPractice,
  McqPractice,
  PbButton,
  PebbleMinimalTopBar,
  ProgrammingPractice,
  ShortAnswerPractice,
  type QuestionDotStatus,
} from '@topsprep/ui';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import {
  applyGradedResult,
  gradeSummaryOf,
  toPracticeQuestion,
} from '../../../../../../lib/practice-routing-api';
import { useSessionResult } from '../../../../../../lib/hooks/use-session-result';
import { useSessionResultItem } from '../../../../../../lib/hooks/use-session-result-item';

/** The submitted answer's native draft value for whichever template renders this question —
 *  the reverse of `toFreeTextAnswer`/the host's own `onSelectOption`/`submitCode` mappings. */
function shortAnswerValueOf(answer: PracticeItemAnswer | null): string {
  if (!answer) return '';
  if (answer.type === 'short-answer') return answer.answers.join('\n');
  if (answer.type === 'description') return answer.text;
  if (answer.type === 'performance' && answer.subtype === 'CASE_ANALYSIS') return answer.text;
  return '';
}

const noop = (): void => undefined;
const asyncNoop = async (): Promise<void> => undefined;

/**
 * @description The Results page's read-only step-through (Standards §6.18 "Read-only question
 * view") — opens the real Zen template the question came from (`readOnly` prop on each of the
 * four, see their own docs), pre-filled from the stored answer and always revealed, instead of a
 * separate standalone card. `useSessionResultItem` fetches the live-session-shaped detail payload
 * (`StudentPracticeItem`/`PracticeResponseResult`), re-revealed with the exact same
 * `toPracticeQuestion`/`applyGradedResult` functions a live session uses. Previous/Next and the
 * page's own nav order come from `useSessionResult`'s already-loaded list, filtered/sorted the
 * same way the Results page itself was — unchanged from before this rewrite.
 */
export default function SessionResultQuestionPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string; index: string }>();
  const searchParams = useSearchParams();
  const sessionId = params.id;
  const currentIndex = Number(params.index);
  const filter = searchParams.get('filter') ?? 'all';
  const sort = searchParams.get('sort') ?? 'order';
  const page = searchParams.get('page') ?? '1';

  const {
    data: session,
    error: sessionError,
    isLoading: sessionLoading,
  } = useSessionResult(sessionId);
  const {
    data: detail,
    error: detailError,
    isLoading: detailLoading,
  } = useSessionResultItem(sessionId, currentIndex);

  const backHref = `/sessions/${sessionId}/results?filter=${filter}&sort=${sort}&page=${page}`;

  if (sessionLoading || detailLoading) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Review" />
        <div className="py-16 text-center text-[13px] text-pb-muted">Loading…</div>
      </div>
    );
  }

  if (sessionError || detailError || !session || !detail) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Review" />
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">Couldn&apos;t load this question.</p>
          <PbButton variant="secondary" onClick={() => router.push(backHref)}>
            Back to results
          </PbButton>
        </div>
      </div>
    );
  }

  const orderedIds =
    sort === 'type'
      ? [...session.items].sort((a, b) => a.type.localeCompare(b.type)).map((item) => item.index)
      : session.items.map((item) => item.index);
  const visibleIds =
    filter === 'all'
      ? orderedIds
      : session.items.filter((item) => item.status === filter).map((item) => item.index);
  const navOrder =
    sort === 'type' ? orderedIds.filter((id) => visibleIds.includes(id)) : visibleIds;
  const positionInNav = navOrder.indexOf(currentIndex);

  if (positionInNav === -1) {
    return (
      <div className="flex min-h-screen w-full flex-col bg-pb-surface">
        <PebbleMinimalTopBar label="Review" />
        <div className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-[15px] font-bold text-pb-ink">
            That question isn&apos;t in this session.
          </p>
          <PbButton variant="secondary" onClick={() => router.push(backHref)}>
            Back to results
          </PbButton>
        </div>
      </div>
    );
  }

  function goTo(index: number): void {
    router.push(
      `/sessions/${sessionId}/results/q/${index}?filter=${filter}&sort=${sort}&page=${page}`,
    );
  }

  const question: PracticeQuestion = applyGradedResult(
    toPracticeQuestion(detail.item),
    detail.result,
  );

  // Standins for the "n of total" chrome, sized to the current filtered/sorted nav order
  // (Standards: "Previous and Next step through the Questions list in its current filter and
  // sort") — not the live session's own question list, which no longer exists. The session-nav
  // sidebar that would normally consume `questions` is hidden in `readOnly` mode, so only its
  // length matters here.
  const navQuestions = navOrder.map((index) => ({ id: String(index), type: question.type }));
  const statusByIndex = new Map(session.items.map((item) => [item.index, item.status]));
  const questionStatuses: QuestionDotStatus[] = navOrder.map((index) => {
    const status = statusByIndex.get(index);
    if (status === 'right') return 'correct';
    if (status === 'wrong') return 'wrong';
    return 'ungraded';
  });

  const sharedProps = {
    status: 'success' as const,
    error: null,
    onRetry: noop,
    sessionTitle: session.title,
    modeLabel: 'Review',
    sessionNumber: 1,
    questions: navQuestions,
    questionStatuses,
    currentMaxPoints: detail.item.maxPoints,
    currentIndex: positionInNav,
    answeredQuestionIds: [],
    flaggedQuestionIds: [],
    notesValue: '',
    onNotesChange: noop,
    notesSaveState: 'idle' as const,
    flagged: false,
    onToggleFlag: noop,
    selfAssessment: null,
    onSelfAssessmentChange: noop,
    onExplainAnswer: async () => ({ succeeded: false, explanation: '' }),
    onJumpTo: noop,
    onPrevious: () => goTo(navOrder[positionInNav - 1]!),
    onNext: () => goTo(navOrder[positionInNav + 1]!),
    onExitConfirmed: noop,
    readOnly: true as const,
    onBackToResults: () => router.push(backHref),
  };
  if (question.type === 'short-answer') {
    return (
      <ShortAnswerPractice
        {...sharedProps}
        question={question}
        answerValue={shortAnswerValueOf(detail.submittedAnswer)}
        onAnswerChange={noop}
        answerSaveState="saved"
        answerLocked
        gradeSummary={gradeSummaryOf(detail.result)}
      />
    );
  }

  if (question.type === 'diagramming') {
    return (
      <DiagrammingPractice
        {...sharedProps}
        question={question}
        diagramXml={
          detail.submittedAnswer?.type === 'performance' &&
          detail.submittedAnswer.subtype === 'UML_DIAGRAM'
            ? detail.submittedAnswer.diagramXml
            : null
        }
        onDiagramChange={noop}
        markedAsDone
        markAsDoneSaveState="saved"
        onToggleMarkedAsDone={noop}
      />
    );
  }

  if (question.type === 'programming') {
    return (
      <ProgrammingPractice
        {...sharedProps}
        question={question}
        code={
          detail.submittedAnswer?.type === 'performance' &&
          detail.submittedAnswer.subtype === 'CODING'
            ? detail.submittedAnswer.sourceCode
            : ''
        }
        onCodeChange={noop}
        codeSaveState="saved"
        runCode={asyncNoop}
        submitCode={asyncNoop}
      />
    );
  }

  return (
    <McqPractice
      {...sharedProps}
      question={question}
      selectedOptionId={
        detail.submittedAnswer?.type === 'multiple-choice'
          ? detail.submittedAnswer.selectedOptionId
          : null
      }
      onSelectOption={noop}
      answerSaveState="saved"
    />
  );
}
