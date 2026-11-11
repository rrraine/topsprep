import { MarkdownText } from './MarkdownText';

export type AiExplanationStatus = 'idle' | 'loading' | 'loaded';

export interface AiExplanationPanelProps {
  readonly status: AiExplanationStatus;
  /** Set once `status` is `'loaded'` — the item's own authored `Question.aiExplanationText`
   *  (Markdown source), read directly from the already-loaded item. May be an empty string (a
   *  content-bank row with no explanation authored, e.g. an empty cell from a bulk import) — the
   *  panel shows a fallback notice rather than a blank body in that case. */
  readonly explanation: string | null;
  /** Words/phrases to bold wherever they appear in the explanation (e.g. the correct answer), so
   *  the key ideas stand out. Matching is case-insensitive and skips text that is already bold or
   *  inside inline code. */
  readonly highlightTerms?: readonly string[];
}

const FALLBACK_EXPLANATION = 'No explanation is available for this question yet.';

/** Authored explanations open with an "**Answer: B. Facade**" line. The answer is already shown
 *  in its own card above the panel, so the panel carries the explanation only. */
const ANSWER_HEADER = /^\s*(?:\*\*)?\s*Answers?\s*:[^\r\n]*[\r\n]+/i;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * @description Drops the leading "Answer: …" header and bolds each highlight term in the rest.
 * Existing `**bold**` and `inline code` segments are left as they are.
 */
export function prepareExplanation(source: string, highlightTerms: readonly string[] = []): string {
  const body = source.replace(ANSWER_HEADER, '').trim();
  const terms = highlightTerms
    .map((term) => term.trim())
    .filter((term) => term.length >= 2)
    .sort((a, b) => b.length - a.length);
  if (terms.length === 0) return body;

  const pattern = new RegExp(`(${terms.map(escapeRegExp).join('|')})`, 'gi');
  return body
    .split(/(\*\*[^*]+\*\*|`[^`]+`)/)
    .map((segment, index) => (index % 2 === 1 ? segment : segment.replace(pattern, '**$1**')))
    .join('');
}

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
  highlightTerms,
}: AiExplanationPanelProps): React.JSX.Element | null {
  if (status === 'idle') return null;

  return (
    <div className="flex flex-col gap-1.5 rounded-xl border border-pb-border-strong bg-pb-surface-2 p-3.5">
      <p className="text-[10px] font-bold tracking-wider text-pb-muted uppercase">AI Explanation</p>
      {status === 'loading' ? (
        <div className="flex flex-col gap-1.5" aria-busy="true">
          <div className="h-3 w-full animate-pulse rounded bg-pb-surface-3" />
          <div className="h-3 w-4/5 animate-pulse rounded bg-pb-surface-3" />
        </div>
      ) : (
        <MarkdownText
          text={
            explanation?.trim()
              ? prepareExplanation(explanation, highlightTerms) || FALLBACK_EXPLANATION
              : FALLBACK_EXPLANATION
          }
          className="text-xs leading-relaxed text-pb-ink"
        />
      )}
    </div>
  );
}
