'use client';

import {
  DIAGRAM_ANSWER_MAX_CHARS,
  PRACTICAL_KIND_LABELS,
  type PracticeDiagramQuestion,
} from '@topsprep/types';
import { useEffect, useState } from 'react';
import { DrawioCanvas } from '../diagram/DrawioCanvas';
import { MarkdownText } from '../shared/MarkdownText';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';
import { ExampleCodeBlock } from './ExampleCodeBlock';
import { PracticalResultPanel, type PracticalResultSummary } from './PracticalResultPanel';
import { QuestionHeaderCard } from './QuestionHeaderCard';

const CANVAS_HEIGHT_PX = 460;

export interface DiagramPracticeProps {
  readonly question: PracticeDiagramQuestion;
  /** The student's draw.io XML. */
  readonly answer: string;
  readonly onAnswerChange: (xml: string) => void;
  /** Called once per click, after the canvas has handed over its last edit. */
  readonly onSubmit: () => void;
  /** Graded: the answer is locked and the model answer + score are shown. */
  readonly submitted: boolean;
  /** A submit is in flight. */
  readonly pending?: boolean;
  readonly result?: PracticalResultSummary;
  /** "Check answers: at the end" — keep the model answer and score hidden after submitting. */
  readonly feedbackHidden?: boolean;
  /** Header card — omitted, no header. */
  readonly questionNumber?: number;
  readonly topicName?: string;
  readonly maxPoints?: number;
  readonly flagged?: boolean;
  readonly onToggleFlag?: () => void;
  readonly onReportQuestion?: OnReportQuestion;
  /** Results review: hides the Flag button. */
  readonly readOnly?: boolean;
}

/**
 * @description Zen/targeted practice template for a diagram (UML/ERD/flowchart) item. Before
 * submitting: the prompt and an editable draw.io canvas. After: the score, AI feedback and the
 * model diagram in a read-only canvas beside the student's own. The model answer never reaches
 * this component before grading (`modelDiagramXml` is empty until then).
 *
 * `DrawioCanvas` reads its `value`/`readOnly` only when it starts, so each canvas is keyed by the
 * question and its mode; Submit remounts the editable canvas first so its pending edit is handed
 * over before `onSubmit` runs.
 */
export function DiagramPractice({
  question,
  answer,
  onAnswerChange,
  onSubmit,
  submitted,
  pending = false,
  result,
  feedbackHidden = false,
  questionNumber,
  topicName = '',
  maxPoints = 0,
  flagged = false,
  onToggleFlag,
  onReportQuestion,
  readOnly = false,
}: DiagramPracticeProps): React.JSX.Element {
  // Bumped by Submit: remounts the editable canvas, which flushes its pending edit on unmount.
  const [submitEpoch, setSubmitEpoch] = useState(0);
  const [submitRequested, setSubmitRequested] = useState(false);

  useEffect(() => {
    if (!submitRequested) return;
    setSubmitRequested(false);
    onSubmit();
    // Fires only when a click requested it; `onSubmit` is read fresh at that time.
  }, [submitRequested]);

  const overLimit = answer.length > DIAGRAM_ANSWER_MAX_CHARS;
  const blank = answer.trim().length === 0;
  const blocked = pending || blank || overLimit;
  const kindLabel = PRACTICAL_KIND_LABELS[question.practicalKind];

  return (
    <div>
      {questionNumber !== undefined ? (
        <QuestionHeaderCard
          topicLabel={topicName}
          questionNumber={questionNumber}
          typeAndPointsLabel={`${kindLabel}${maxPoints > 0 ? ` · ${maxPoints} pts` : ''}`}
          flagged={flagged}
          onToggleFlag={onToggleFlag ?? (() => undefined)}
          readOnly={readOnly}
        />
      ) : null}

      <MarkdownText
        questionText
        text={question.prompt}
        className="mt-4 text-base text-pb-ink sm:text-[17px] [&_p]:whitespace-pre-line"
      />
      {question.context ? <ExampleCodeBlock context={question.context} className="mt-8" /> : null}

      {submitted ? (
        <div className={`mt-6 grid gap-4 ${feedbackHidden ? '' : 'md:grid-cols-2'}`}>
          <section aria-label="Your diagram" className="flex min-w-0 flex-col gap-2">
            <h3 className="text-xs font-semibold text-pb-ink">Your diagram</h3>
            <div className="overflow-hidden rounded-xl border border-pb-border-strong">
              <DrawioCanvas
                key={`${question.id}-review-mine`}
                value={answer}
                onChange={() => undefined}
                readOnly
                kind={question.practicalKind}
                height={CANVAS_HEIGHT_PX}
              />
            </div>
          </section>
          {feedbackHidden ? null : (
            <section aria-label="Model diagram" className="flex min-w-0 flex-col gap-2">
              <h3 className="text-xs font-semibold text-pb-ink">Model diagram</h3>
              <div className="overflow-hidden rounded-xl border border-pb-green-200">
                {question.modelDiagramXml ? (
                  <DrawioCanvas
                    key={`${question.id}-review-model`}
                    value={question.modelDiagramXml}
                    onChange={() => undefined}
                    readOnly
                    kind={question.practicalKind}
                    height={CANVAS_HEIGHT_PX}
                  />
                ) : (
                  <p className="p-4 text-sm text-pb-faint">No model diagram is available.</p>
                )}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-pb-border-strong bg-pb-surface p-4 sm:p-5">
          <p className="text-xs font-semibold text-pb-ink">Your diagram</p>
          <div className="overflow-hidden rounded-xl border border-pb-border">
            <DrawioCanvas
              key={`${question.id}-edit-${submitEpoch}`}
              value={answer}
              onChange={onAnswerChange}
              kind={question.practicalKind}
              height={CANVAS_HEIGHT_PX}
            />
          </div>
          {overLimit ? (
            <p role="alert" className="text-[11px] text-pb-red-700">
              This diagram is too large to submit. Simplify it.
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-3">
            <span className="text-[11px] text-pb-muted">Submitting costs your free AI usage.</span>
            <button
              type="button"
              disabled={blocked}
              onClick={() => {
                setSubmitEpoch((epoch) => epoch + 1);
                setSubmitRequested(true);
              }}
              className={`rounded-full px-5 py-2 text-xs font-semibold transition-colors duration-150 active:scale-95 ${
                blocked
                  ? 'cursor-not-allowed bg-pb-disabled text-pb-faint'
                  : 'bg-pb-action text-pb-surface hover:bg-pb-action-hover'
              }`}
            >
              {pending ? 'Checking…' : 'Submit'}
            </button>
          </div>
        </div>
      )}

      {submitted && feedbackHidden ? (
        <p className="mt-4 text-sm text-pb-muted">
          Answer submitted. Your score and feedback appear on the Results page.
        </p>
      ) : null}
      {submitted && !feedbackHidden ? (
        <div className="mt-4 overflow-hidden rounded-xl border border-pb-green-200 bg-pb-surface p-5">
          <PracticalResultPanel result={result} explanation={question.explanation} />
          {onReportQuestion ? (
            <ReportQuestionLink key={question.id} onReport={onReportQuestion} className="mt-4" />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
