import { highlightRanges } from '../../../lib/library-filter';

export interface LibraryHighlightedTextProps {
  text: string;
  keyword: string;
  className?: string;
}

/**
 * @description Renders `text` with every case-insensitive `keyword` occurrence wrapped in a
 * highlighted `<mark>` (`green-100` background, `green-700` text, 3px radius — README
 * "Highlighting"). Falls back to plain text when there's no keyword or no match.
 */
export function LibraryHighlightedText({
  text,
  keyword,
  className = '',
}: LibraryHighlightedTextProps): React.JSX.Element {
  const ranges = highlightRanges(text, keyword);
  if (ranges.length === 0) return <span className={className}>{text}</span>;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  ranges.forEach((range, index) => {
    if (range.start > cursor) parts.push(text.slice(cursor, range.start));
    parts.push(
      <mark key={index} className="rounded-[3px] bg-pb-green-100 text-pb-green-700">
        {text.slice(range.start, range.end)}
      </mark>,
    );
    cursor = range.end;
  });
  if (cursor < text.length) parts.push(text.slice(cursor));

  return <span className={className}>{parts}</span>;
}
