import { MarkdownText } from './MarkdownText';

export type AiExplanationStatus = 'idle' | 'loading' | 'loaded';

export interface AiExplanationPanelProps {
  readonly status: AiExplanationStatus;
  /** Set once `status` is `'loaded'` — the item's own authored `Question.aiExplanationText`
   *  (Markdown source), read directly from the already-loaded item. May be an empty string (a
   *  content-bank row with no explanation authored, e.g. an empty cell from a bulk import) — the
   *  panel shows a fallback notice rather than a blank body in that case. */
  readonly explanation: string | null;
}

const FALLBACK_EXPLANATION = 'No explanation is available for this question yet.';

/**
 * @description Renders the item's authored explanation (`Question.aiExplanationText`) — shown
 * alongside (not replacing) the item's authored rationale text above it. This is static,
 * admin-authored content read straight off the item already in hand; it never calls the AI
 * Gateway (that was the old per-answer `explainItem` behavior — removed, since the stored
 * explanation is the same for every student and doesn't need regenerating).
 */
export function AiExplanationPanel({
  status,
  explanation,
}: AiExplanationPanelProps): React.JSX.Element | null {
  if (status === 'idle') return null;

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-pb-green-200 bg-pb-green-50 p-3">
      <p className="text-[10px] font-bold tracking-wider text-pb-green-700 uppercase">
        AI Explanation
      </p>
      {status === 'loading' ? (
        <div className="flex flex-col gap-1.5" aria-busy="true">
          <div className="h-3 w-full animate-pulse rounded bg-pb-green-100" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-pb-green-100" />
        </div>
      ) : (
        <MarkdownText
          text={explanation?.trim() ? explanation : FALLBACK_EXPLANATION}
          className="text-xs leading-relaxed text-pb-ink"
        />
      )}
    </div>
  );
}
