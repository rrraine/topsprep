'use client';

import { MarkdownText } from '@topsprep/ui';
import { useLayoutEffect, useRef, useState } from 'react';

/** Lines of text shown before a long description is cut off with a "More" button. */
const COLLAPSED_LINES = 3;
/** Matches the `leading-relaxed` (1.625) line height the text is set in. */
const LINE_HEIGHT_EM = 1.625;

export interface ExpandableDescriptionProps {
  /** Markdown source — a Section's or Subsection's `description`. */
  text: string;
  className?: string;
}

/**
 * @description A syllabus description shown in full when it is short, or cut off after three lines
 * with a "More" / "Less" button when it is longer. Whether it is long is measured, not guessed from
 * the character count, so it follows the real wrapping at any width.
 */
export function ExpandableDescription({
  text,
  className = '',
}: ExpandableDescriptionProps): React.JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const measure = (): void => {
      // While collapsed the box is clipped, so its content is taller than the box when long.
      if (!expanded) setOverflowing(body.scrollHeight > body.clientHeight + 1);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(body);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <div className={className}>
      <div
        ref={bodyRef}
        className={`text-[12px] ${expanded ? '' : 'overflow-hidden'}`}
        style={expanded ? undefined : { maxHeight: `${COLLAPSED_LINES * LINE_HEIGHT_EM}em` }}
      >
        <MarkdownText text={text} className="text-[12px] leading-relaxed text-pb-muted" />
      </div>
      {overflowing || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
          className="mt-1 text-[12px] font-semibold text-pb-ink underline decoration-[0.5px] underline-offset-[3px] hover:text-pb-green-700"
        >
          {expanded ? 'Less' : 'More'}
        </button>
      ) : null}
    </div>
  );
}
