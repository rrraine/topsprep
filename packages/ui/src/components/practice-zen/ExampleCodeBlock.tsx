import type { PracticeItemContext } from '@topsprep/types';

export interface ExampleCodeBlockProps {
  context: PracticeItemContext;
  className?: string;
}

/**
 * @description "Example" block (`screenshots/12-diagnostic-question.jpg`, SCREEN_SPECS.md §S7:
 * "Optional 'Example' blocks, which can be text, code, candidate chips, a table, or a diagram"):
 * a small green "Example" tag sitting on a bordered card's top edge. Backed by `context`
 * (`PracticeItemContext`, renamed from the old `exampleCode: string` prop) — its `'text'` variant
 * covers prose/tables/fenced code (rendered preformatted, same as the old code-only block; Ⓐ Ⓑ Ⓒ
 * Ⓓ circled-letter markers are literal Unicode already in the markdown, no special parsing here)
 * and its `'image'` variant renders the context image. Only these two are modeled so far; the
 * spec's candidate-chips/table variants aren't built yet.
 */
export function ExampleCodeBlock({
  context,
  className = '',
}: ExampleCodeBlockProps): React.JSX.Element {
  return (
    <div className={`relative ${className}`}>
      <span className="absolute -top-3 left-4 rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
        Example
      </span>
      {context.type === 'image' ? (
        <div className="overflow-x-auto rounded-2xl border border-pb-border bg-pb-surface p-5 pt-6">
          <img src={context.imageUrl} alt={context.altText} className="max-w-full rounded-lg" />
        </div>
      ) : (
        <pre className="overflow-x-auto rounded-2xl border border-pb-border bg-pb-surface p-5 pt-6 font-mono text-[13px] leading-relaxed text-pb-ink">
          {context.markdown}
        </pre>
      )}
    </div>
  );
}
