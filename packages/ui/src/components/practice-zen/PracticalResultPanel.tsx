import { AiExplanationPanel } from '../shared/AiExplanationPanel';

export interface PracticalResultSummary {
  /** `null` when grading couldn't produce a verdict. */
  readonly pointsAwarded: number | null;
  readonly maxPoints: number;
  readonly feedback: string | null;
  /** `false` when the student skipped the question (review only) — shown as "not answered"
   *  rather than as a grading failure. Defaults to `true`. */
  readonly answered?: boolean;
}

export interface PracticalResultPanelProps {
  readonly result?: PracticalResultSummary;
  /** The item's author-written explanation, shown once graded. */
  readonly explanation: string;
}

/**
 * @description The score line, AI feedback and explanation under a graded practical (diagram/code)
 * answer. Shows "Checking your answer…" until `result` arrives, and a notice when grading produced
 * no verdict (or that the question was skipped, in review). Never rendered before the student submits.
 */
export function PracticalResultPanel({
  result,
  explanation,
}: PracticalResultPanelProps): React.JSX.Element {
  if (!result) return <p className="text-sm text-pb-faint">Checking your answer…</p>;
  const graded = result.pointsAwarded !== null;
  const skipped = result.answered === false;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-pb-ink">
        {skipped
          ? "You didn't answer this question."
          : graded
            ? `Score: ${result.pointsAwarded} / ${result.maxPoints}`
            : "We couldn't grade this answer right now — it won't affect your mastery."}
      </p>
      {result.feedback ? (
        <div className="flex flex-col gap-1.5 rounded-xl border border-pb-green-200 bg-pb-green-50 p-3.5">
          <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">
            AI Feedback
          </p>
          <p className="text-xs leading-relaxed whitespace-pre-line text-pb-ink">
            {result.feedback}
          </p>
        </div>
      ) : null}
      <AiExplanationPanel
        status={explanation ? 'loaded' : 'idle'}
        explanation={explanation || null}
      />
    </div>
  );
}
