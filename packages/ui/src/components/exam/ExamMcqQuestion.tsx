'use client';

import { EXAM_OPTION_FONT_PX, EXAM_QUESTION_FONT_PX } from './ExamZoomControl';
import { ExamCodeBlock } from './ExamCodeBlock';
import { MermaidDiagram } from './MermaidDiagram';
import { MarkdownText } from '../shared/MarkdownText';
import { ReportQuestionLink, type OnReportQuestion } from '../shared/ReportQuestionLink';

export interface ExamMcqOption {
  id: string;
  text: string;
}

export interface ExamMcqQuestionProps {
  /** Domain tile beside the heading, e.g. "M1". Omitted when unknown. */
  domainCode?: string | null;
  /** Small line above the heading, e.g. the item's topic. */
  eyebrow: string;
  questionNumber: number;
  /** e.g. "Multiple choice". */
  typeLabel: string;
  points: number;
  prompt: string;
  /** Code snippet shown under the question. */
  code?: { language: string; text: string } | null;
  /** Mermaid diagram shown under the question (and under the code, if both). */
  diagram?: { type: 'mermaid'; source: string } | null;
  /** An extra choice shown last and unnumbered, e.g. "I don't know". */
  extraOption?: { id: string; text: string } | null;
  options: readonly ExamMcqOption[];
  selectedOptionId: string | null;
  onSelect: (optionId: string) => void;
  flagged: boolean;
  onToggleFlag: () => void;
  zoomLevel: number;
  onPrevious: () => void;
  onNext: () => void;
  isFirst: boolean;
  isLast: boolean;
  /** Shows a "Report this question" link under the choices when given. */
  onReportQuestion?: OnReportQuestion;
}

function EnterHint({ isLast }: { isLast: boolean }): React.JSX.Element {
  return (
    <span className="flex items-center gap-1.5 text-[11px] text-pb-muted">
      <kbd className="rounded-md border border-pb-border-strong bg-pb-surface-2 px-1.5 py-0.5 font-sans text-[11px] font-semibold text-pb-ink">
        Enter
      </kbd>
      {isLast ? 'to finish' : 'for next'}
    </span>
  );
}

const OPTION_NUMERALS = ['①', '②', '③', '④', '⑤', '⑥'];

/**
 * @description One exam multiple-choice question (prototype `exZenActive` + `exIsMC`): a heading
 * row — the domain tile (e.g. "M1") and the topic eyebrow over "Question N" on the left, the
 * "type · points" chip and a flag icon on the right — a divider, the prompt and options sized by
 * the header's text-size control, and an "Enter for next" hint with a joined Previous/Next pair
 * under a divider. The Enter key itself is wired by the host page, which knows what "next" means
 * on the last question. Answers are only recorded, never marked right or
 * wrong here — the exams that use this give no feedback until they're submitted.
 * @param props - Question content, the current answer and flag, zoom level, and navigation.
 */
export function ExamMcqQuestion({
  domainCode,
  eyebrow,
  questionNumber,
  typeLabel,
  points,
  prompt,
  code = null,
  diagram = null,
  extraOption = null,
  options,
  selectedOptionId,
  onSelect,
  flagged,
  onToggleFlag,
  zoomLevel,
  onPrevious,
  onNext,
  isFirst,
  isLast,
  onReportQuestion,
}: ExamMcqQuestionProps): React.JSX.Element {
  const questionFont = EXAM_QUESTION_FONT_PX[zoomLevel] ?? EXAM_QUESTION_FONT_PX[1];
  const optionFont = EXAM_OPTION_FONT_PX[zoomLevel] ?? EXAM_OPTION_FONT_PX[1];

  return (
    <div className="mx-auto flex w-full max-w-[760px] flex-col gap-5 px-6 pt-7 pb-10">
      <div className="flex flex-col gap-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3.5">
            {domainCode ? (
              <span className="flex size-12 shrink-0 items-center justify-center rounded-[14px] border border-pb-border text-[15px] font-bold">
                {domainCode}
              </span>
            ) : null}
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-[12px] font-medium text-pb-muted">{eyebrow}</span>
              <h2 className="text-[17px] font-bold tracking-[-0.01em]">
                Question {questionNumber}
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-pb-track-row-border bg-pb-track-row px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap text-pb-track-fill-ink">
              {typeLabel} · {points} pts
            </span>
            <button
              type="button"
              onClick={onToggleFlag}
              aria-pressed={flagged}
              aria-label={flagged ? 'Flagged for review' : 'Flag for review'}
              title={flagged ? 'Flagged for review' : 'Flag for review'}
              className="flex size-8 items-center justify-center rounded-lg transition-colors duration-200 hover:bg-pb-surface-3"
            >
              <svg
                viewBox="0 0 24 24"
                className="size-[18px]"
                fill={flagged ? 'var(--pb-red-600)' : 'none'}
                stroke="var(--pb-red-600)"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M5 21V4" />
                <path d="M5 4h11l-2 4 2 4H5" />
              </svg>
            </button>
          </div>
        </div>
        <div className="h-px bg-pb-border" />
      </div>

      <div className="mt-1.5" style={{ fontSize: questionFont }}>
        <MarkdownText
          questionText
          text={prompt}
          className="leading-[1.55] text-pretty text-pb-ink [&_p]:whitespace-pre-line"
        />
      </div>

      {code || diagram ? (
        // The same "Context" box every other question page uses.
        <div className="relative mt-2">
          <span className="absolute -top-3 left-4 z-10 rounded-full bg-pb-green-100 px-2.5 py-1 text-[11px] font-semibold text-pb-green-700">
            Example
          </span>
          <div className="flex flex-col gap-3 rounded-2xl border border-pb-border bg-pb-surface p-5 pt-6">
            {code ? (
              <ExamCodeBlock language={code.language} text={code.text} zoomLevel={zoomLevel} />
            ) : null}
            {diagram ? (
              <MermaidDiagram
                key={diagram.source}
                source={diagram.source}
                label={`Diagram for question ${questionNumber}`}
              />
            ) : null}
          </div>
        </div>
      ) : null}

      <div
        role="radiogroup"
        aria-label={`Question ${questionNumber} options`}
        className="flex flex-col gap-2.5"
      >
        {options.map((option, index) => {
          const selected = option.id === selectedOptionId;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onSelect(option.id)}
              className={`flex min-h-12 items-center gap-3 rounded-[14px] border px-4 py-2.5 text-left font-medium transition-colors duration-200 hover:border-pb-ink ${
                selected
                  ? 'border-pb-choice-border bg-pb-choice hover:bg-pb-choice-hover'
                  : 'border-pb-border bg-pb-surface hover:bg-pb-surface-2'
              }`}
              style={{ fontSize: optionFont }}
            >
              <span
                aria-hidden="true"
                className={`size-[18px] shrink-0 rounded-full border-[1.5px] shadow-[inset_0_0_0_3px_var(--pb-surface)] ${
                  selected
                    ? 'border-pb-choice-border bg-pb-choice-border'
                    : 'border-pb-border-strong bg-pb-surface'
                }`}
              />
              <span className="font-bold text-pb-muted">{OPTION_NUMERALS[index] ?? index + 1}</span>
              <span
                className={`whitespace-pre-wrap ${
                  option.text.includes('\n') ? 'font-mono text-[0.92em] leading-[1.6]' : ''
                }`}
              >
                {option.text}
              </span>
            </button>
          );
        })}
        {extraOption ? (
          <button
            type="button"
            role="radio"
            aria-checked={extraOption.id === selectedOptionId}
            onClick={() => onSelect(extraOption.id)}
            className={`flex min-h-12 items-center gap-3 rounded-[14px] border border-dashed px-4 py-2.5 text-left font-medium transition-colors duration-200 hover:border-pb-ink ${
              extraOption.id === selectedOptionId
                ? 'border-pb-choice-border bg-pb-surface-3'
                : 'border-pb-border-strong bg-pb-surface hover:bg-pb-surface-2'
            }`}
            style={{ fontSize: optionFont }}
          >
            <span
              aria-hidden="true"
              className={`size-[18px] shrink-0 rounded-full border-[1.5px] shadow-[inset_0_0_0_3px_var(--pb-surface)] ${
                extraOption.id === selectedOptionId
                  ? 'border-pb-choice-border bg-pb-choice-border'
                  : 'border-pb-border-strong bg-pb-surface'
              }`}
            />
            <span className="text-pb-muted">{extraOption.text}</span>
          </button>
        ) : null}
      </div>

      {onReportQuestion ? (
        <ReportQuestionLink key={`${questionNumber}-${prompt}`} onReport={onReportQuestion} />
      ) : null}

      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3 border-t border-pb-divider pt-[18px]">
        <EnterHint isLast={isLast} />
        <div className="flex">
          <button
            type="button"
            onClick={onPrevious}
            disabled={isFirst}
            className="h-[42px] rounded-l-full border-[1.5px] border-pb-ink bg-pb-surface px-[18px] text-[12px] font-semibold transition-colors duration-200 hover:bg-pb-surface-3"
          >
            ‹ Previous
          </button>
          <button
            type="button"
            onClick={onNext}
            className="h-[42px] rounded-r-full border-[1.5px] border-l-0 border-pb-ink bg-pb-surface px-[18px] text-[12px] font-semibold transition-colors duration-200 hover:bg-pb-surface-3"
          >
            {isLast ? 'End' : 'Next ›'}
          </button>
        </div>
      </div>
    </div>
  );
}
