'use client';

import type { PracticeItemContext } from '@topsprep/types';
import { useState } from 'react';
import { MarkdownText } from '../shared/MarkdownText';

export interface ExampleCodeBlockProps {
  context: PracticeItemContext;
  className?: string;
}

/** Matches a trailing `**Candidates:** TCP · UDP · ICMP` line — the content bank already embeds
 *  a question's answer candidates in `ContextBlock.contextTextcode` this way (e.g. an MCQ whose
 *  context labels Ⓐ/Ⓑ/Ⓒ against a fixed term list) rather than as its own column. */
const CANDIDATES_PATTERN = /\n*\*\*Candidates:\*\*[ \t]*(.+)\s*$/i;

/** Splits `**Candidates:** a · b · c` off the end of a context block's markdown into its own
 *  list, so it can render as chips (SCREEN_SPECS.md §S7's "candidate chips" variant) instead of
 *  raw `**bold**` text inside the preformatted block. `candidates` is `[]` when the block has no
 *  such line — most context blocks don't. */
function splitCandidates(markdown: string): { text: string; candidates: string[] } {
  const match = CANDIDATES_PATTERN.exec(markdown);
  if (!match) return { text: markdown, candidates: [] };
  const candidates = match[1]!
    .split('·')
    .map((candidate) => candidate.trim())
    .filter((candidate) => candidate.length > 0);
  return { text: markdown.slice(0, match.index).trimEnd(), candidates };
}

/** A single candidate term, e.g. "TCP" — the "·"-joined list `**Candidates:**` carried as plain
 *  text in the markdown becomes individually styled pills instead. */
function CandidatePill({ children }: { children: string }): React.JSX.Element {
  return (
    <span className="rounded-md border border-pb-border bg-pb-surface-2 px-2.5 py-1 text-xs font-medium text-pb-ink">
      {children}
    </span>
  );
}

/** Last-resort fallback — `ContextBlockImage.altText` is a required column and should never
 *  actually be empty, but a bad row (e.g. a blank cell that slipped through a bulk import) must
 *  never render as a blank label or an empty screen-reader announcement. */
const FALLBACK_ALT_TEXT = 'Image unavailable.';

/** Renders the context image, falling back to its `altText` as visible body text (not just the
 *  native `alt` attribute) when the image fails to load — e.g. a placeholder `imagePath` from a
 *  bulk import that hasn't been uploaded to real storage yet. Three-tier: the image itself, then
 *  `altText` if it fails, then `FALLBACK_ALT_TEXT` if `altText` is also empty. */
function ExampleImage({
  imageUrl,
  altText,
}: {
  imageUrl: string;
  altText: string;
}): React.JSX.Element {
  const [failed, setFailed] = useState(false);
  const displayAltText = altText.trim() ? altText : FALLBACK_ALT_TEXT;

  if (failed) {
    return (
      <div
        className="rounded-lg border border-dashed border-pb-border bg-pb-surface-2 p-4"
        role="img"
        aria-label={displayAltText}
      >
        {/* `altText` is Markdown source (e.g. a diagram's text description) — rendered, not
         *  shown as raw syntax. The `aria-label` above carries the literal text for screen
         *  readers, since Markdown syntax can't render inside an ARIA attribute. */}
        <MarkdownText text={displayAltText} className="text-sm text-pb-faint" />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={displayAltText}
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
 * is `ContextBlock.contextTextcode`, Markdown source rendered via `MarkdownText` (prose, tables,
 * fenced code all render properly — not raw `**`/`` ``` `` syntax in a preformatted block; Ⓐ Ⓑ Ⓒ
 * Ⓓ circled-letter markers are literal Unicode already in the markdown, so they just pass
 * through), plus the "candidate chips" variant when the text ends in `**Candidates:** a · b · c`
 * (`splitCandidates`) — and its `'image'` variant renders the context image (via `ExampleImage`,
 * falling back to the visible `altText` if the image doesn't load). The spec's table/diagram
 * variants aren't built yet.
 */
export function ExampleCodeBlock({
  context,
  className = '',
}: ExampleCodeBlockProps): React.JSX.Element {
  const { text, candidates } =
    context.type === 'text' ? splitCandidates(context.markdown) : { text: '', candidates: [] };

  return (
    <div className={`relative ${className}`}>
      <span className="absolute -top-4 left-4 rounded-full bg-pb-green-100 px-3.5 py-1.5 text-[13px] font-semibold text-pb-green-700">
        Example
      </span>
      {context.type === 'image' ? (
        <div className="overflow-x-auto rounded-2xl border border-pb-ink bg-pb-surface p-5 pt-7">
          <ExampleImage imageUrl={context.imageUrl} altText={context.altText} />
        </div>
      ) : (
        <div className="rounded-2xl border border-pb-ink bg-pb-surface p-6 pt-8">
          {/* Long lines wrap instead of scrolling sideways; roughly ten lines of plain text
           *  show before it scrolls down (10 × the 1.625 line height, plus the top/bottom
           *  padding) — a block/table/fenced-code element inside may naturally run taller. */}
          <div
            className="overflow-x-hidden overflow-y-auto"
            style={{ maxHeight: 'calc(10 * 1.625em + 5.5rem)' }}
          >
            <MarkdownText
              text={text}
              chips
              questionText
              className="text-sm leading-[1.75] text-pb-ink [&_p]:whitespace-pre-line"
            />
          </div>
          {candidates.length > 0 ? (
            <div
              className={`flex flex-wrap items-center gap-2 ${text ? 'mt-3 border-t border-pb-border pt-3' : ''}`}
            >
              <span className="text-[10px] font-bold tracking-wider text-pb-muted uppercase">
                Candidates
              </span>
              {candidates.map((candidate, index) => (
                <span key={`${index}-${candidate}`} className="flex items-center gap-2">
                  {index > 0 ? (
                    <span className="text-pb-faint" aria-hidden="true">
                      ·
                    </span>
                  ) : null}
                  <CandidatePill>{candidate}</CandidatePill>
                </span>
              ))}
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
