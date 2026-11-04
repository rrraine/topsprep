'use client';

import type { PracticeItemContext } from '@topsprep/types';
import { useState } from 'react';

export interface ExampleCodeBlockProps {
  context: PracticeItemContext;
  className?: string;
}

/** Renders the context image, falling back to its `altText` as visible body text (not just the
 *  native `alt` attribute) when the image fails to load — e.g. a placeholder `imagePath` from a
 *  bulk import that hasn't been uploaded to real storage yet. */
function ExampleImage({
  imageUrl,
  altText,
}: {
  imageUrl: string;
  altText: string;
}): React.JSX.Element {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className="rounded-lg border border-dashed border-pb-border bg-pb-surface-2 p-4">
        <p className="text-sm text-pb-faint" role="img" aria-label={altText}>
          {altText || 'Image unavailable.'}
        </p>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={altText}
      className="max-w-full rounded-lg"
      onError={() => setFailed(true)}
    />
  );
}

/**
 * @description "Example" block (`screenshots/12-diagnostic-question.jpg`, SCREEN_SPECS.md §S7:
 * "Optional 'Example' blocks, which can be text, code, candidate chips, a table, or a diagram"):
 * a small green "Example" tag sitting on a bordered card's top edge. Backed by `context`
 * (`PracticeItemContext`, renamed from the old `exampleCode: string` prop) — its `'text'` variant
 * covers prose/tables/fenced code (rendered preformatted, same as the old code-only block; Ⓐ Ⓑ Ⓒ
 * Ⓓ circled-letter markers are literal Unicode already in the markdown, no special parsing here)
 * and its `'image'` variant renders the context image (via `ExampleImage`, falling back to the
 * visible `altText` if the image doesn't load). Only these two are modeled so far; the spec's
 * candidate-chips/table variants aren't built yet.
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
          <ExampleImage imageUrl={context.imageUrl} altText={context.altText} />
        </div>
      ) : (
        // Long lines wrap instead of scrolling sideways; five lines show before it scrolls down
        // (5 × the 1.625 line height, plus the top/bottom padding).
        <pre
          className="overflow-x-hidden overflow-y-auto rounded-2xl border border-pb-border bg-pb-surface p-5 pt-6 font-mono text-[13px] leading-relaxed break-words whitespace-pre-wrap text-pb-ink"
          style={{ maxHeight: 'calc(5 * 1.625em + 2.75rem)' }}
        >
          {context.markdown}
        </pre>
      )}
    </div>
  );
}
