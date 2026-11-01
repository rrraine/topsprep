import { EXAM_CODE_FONT_PX } from './ExamZoomControl';

export interface ExamCodeBlockProps {
  language: string;
  text: string;
  zoomLevel: number;
}

/**
 * @description A question's code snippet: monospace, line breaks kept, scrolls sideways instead
 * of wrapping, sized by the header's text-size control. The language is shown as a small label
 * (omitted for plain `text`).
 */
export function ExamCodeBlock({
  language,
  text,
  zoomLevel,
}: ExamCodeBlockProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      {language !== 'text' ? (
        <span className="text-[11px] font-semibold tracking-wide text-pb-muted uppercase">
          {language}
        </span>
      ) : null}
      <pre
        className="overflow-x-auto rounded-[14px] border border-pb-border bg-pb-surface-2 px-4 py-3 font-mono leading-[1.7] text-pb-ink"
        style={{ fontSize: EXAM_CODE_FONT_PX[zoomLevel] ?? EXAM_CODE_FONT_PX[1] }}
      >
        <code>{text}</code>
      </pre>
    </div>
  );
}
