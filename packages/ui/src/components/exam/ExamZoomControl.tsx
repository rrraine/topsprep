'use client';

/** Number of text-size steps (prototype `zoomDots`: five bars, levels 0–4). */
export const EXAM_ZOOM_LEVELS = 5;

/** Default text size — the prototype opens on its second step (`st.zoom ?? 1`). */
export const EXAM_DEFAULT_ZOOM = 1;

/** Question text px per zoom level (prototype `qFont`). */
export const EXAM_QUESTION_FONT_PX = [14, 16, 18, 20, 22] as const;

/** Answer option px per zoom level (prototype `optFont`). */
export const EXAM_OPTION_FONT_PX = [13, 14, 15, 17, 19] as const;

/** Code block px per zoom level (prototype `codeFont`). */
export const EXAM_CODE_FONT_PX = [12, 13, 14, 16, 18] as const;

export interface ExamZoomControlProps {
  /** 0 to `EXAM_ZOOM_LEVELS - 1`. */
  level: number;
  onChange: (level: number) => void;
}

/**
 * @description The exam header's text-size control (prototype `hdrZoom`): a "−" button, five
 * short bars filled ink up to the current level (each one clickable to jump straight to it), and
 * a "+" button, inside one outlined pill.
 * @param props - The current level and its change handler.
 */
export function ExamZoomControl({ level, onChange }: ExamZoomControlProps): React.JSX.Element {
  const max = EXAM_ZOOM_LEVELS - 1;

  return (
    <div
      role="group"
      aria-label="Text size"
      className="flex h-[34px] shrink-0 items-center gap-2 rounded-full border border-pb-border px-1.5"
    >
      <button
        type="button"
        onClick={() => onChange(Math.max(0, level - 1))}
        disabled={level === 0}
        aria-label="Smaller text"
        title="Smaller text"
        className="flex size-[26px] items-center justify-center rounded-full text-[15px] font-bold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
      >
        −
      </button>
      <div className="flex items-center gap-1.5">
        {Array.from({ length: EXAM_ZOOM_LEVELS }, (_, index) => (
          <button
            key={index}
            type="button"
            onClick={() => onChange(index)}
            aria-label={`Text size ${index + 1} of ${EXAM_ZOOM_LEVELS}`}
            aria-pressed={index === level}
            className={`h-1 w-3.5 rounded-full transition-colors duration-200 ${
              index <= level ? 'bg-pb-ink' : 'bg-pb-border-strong'
            }`}
          />
        ))}
      </div>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, level + 1))}
        disabled={level === max}
        aria-label="Larger text"
        title="Larger text"
        className="flex size-[26px] items-center justify-center rounded-full text-[15px] font-bold text-pb-ink transition-colors duration-200 hover:bg-pb-surface-3"
      >
        +
      </button>
    </div>
  );
}
