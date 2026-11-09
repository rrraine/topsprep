'use client';

import { useState } from 'react';
import { CircleCheckIcon } from '../icons/CircleCheckIcon';
import { MarkdownText } from './MarkdownText';

// --- Several short answers (A, B, C …) ---------------------------------------------------------

/** Splits a saved several-answers value (one answer per line) into exactly `count` blanks. */
export function splitBlanks(value: string, count: number): string[] {
  const lines = value.split('\n');
  return Array.from({ length: count }, (_, index) => lines[index] ?? '');
}

/** Joins the blanks back into the saved value (one answer per line). */
export function joinBlanks(blanks: readonly string[]): string {
  return blanks.map((blank) => blank.replace(/\r?\n/g, ' ')).join('\n');
}

export interface ShortAnswerBlanksProps {
  /** How many separate answers the question asks for. */
  readonly count: number;
  /** The saved value — one answer per line. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly readOnly?: boolean;
  /** Font size for the inputs, e.g. from the exam's zoom control. */
  readonly fontSizePx?: number;
}

/**
 * @description One labelled blank per answer — A [ ], B [ ], C [ ] — for a question that asks for
 * several answers. The value is a single newline-joined string, the same shape a single answer box
 * saves, so autosave, restore and grading don't change.
 */
export function ShortAnswerBlanks({
  count,
  value,
  onChange,
  readOnly = false,
  fontSizePx,
}: ShortAnswerBlanksProps): React.JSX.Element {
  const blanks = splitBlanks(value, count);

  return (
    <div className="flex flex-col gap-2.5">
      {blanks.map((blank, index) => {
        const label = String.fromCharCode(65 + index);
        return (
          <div key={label} className="flex items-center gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-pb-border-strong text-xs font-bold text-pb-faint">
              {label}
            </span>
            <input
              type="text"
              aria-label={`Answer ${label}`}
              value={blank}
              onChange={(event) => {
                const next = [...blanks];
                next[index] = event.target.value;
                onChange(joinBlanks(next));
              }}
              readOnly={readOnly}
              placeholder="Type your answer…"
              style={fontSizePx ? { fontSize: fontSizePx } : undefined}
              className="min-w-0 flex-1 rounded-xl border border-pb-border bg-pb-surface px-4 py-2.5 text-sm text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
            />
          </div>
        );
      })}
    </div>
  );
}

// --- Sub-question prompts (the content bank's `///SUBQUESTIONS` block) -------------------------

const SUBQUESTIONS_MARKER = '///SUBQUESTIONS';
const SUB_PART_HEADER = /\/\/\/\((\d+)\)\s*\n?/g;

/** Splits a `Question.questionText` authored with the content bank's `///SUBQUESTIONS` block —
 *  the shared stem, then `///SUBQUESTIONS` on its own line, then one `///(1)`/`///(2)`… header
 *  per part — into that stem and each part's own statement. A prompt without the marker (every
 *  single-part question, and multi-part ones written before this convention) comes back as the
 *  stem whole with no parts; the caller falls back to showing it unsplit. */
export function splitSubQuestionPrompt(prompt: string): { stem: string; parts: string[] } {
  const markerIndex = prompt.indexOf(SUBQUESTIONS_MARKER);
  if (markerIndex === -1) return { stem: prompt, parts: [] };

  const stem = prompt.slice(0, markerIndex).trim();
  const block = prompt.slice(markerIndex + SUBQUESTIONS_MARKER.length);
  const headers = [...block.matchAll(SUB_PART_HEADER)];
  if (headers.length === 0) return { stem, parts: [] };

  const byIndex = new Map<number, string>();
  headers.forEach((header, position) => {
    const index = Number(header[1]) - 1;
    const start = header.index! + header[0].length;
    const end = position + 1 < headers.length ? headers[position + 1]!.index! : block.length;
    byIndex.set(index, block.slice(start, end).trim());
  });

  const parts = Array.from({ length: headers.length }, (_, index) => byIndex.get(index) ?? '');
  return { stem, parts };
}

// --- Sub-questions (Question 1 | Question 2 …) --------------------------------------------------

const SUB_HEADER = /^Question (\d+):\n/;

/** Saves the parts as one readable string — `Question 1:\n…\n\nQuestion 2:\n…` — so grading and
 *  anyone reading the saved answer can tell the parts apart. */
export function encodeSubAnswers(parts: readonly string[]): string {
  if (parts.every((part) => part.trim().length === 0)) return '';
  return parts.map((part, index) => `Question ${index + 1}:\n${part}`).join('\n\n');
}

/** Reads a saved value back into exactly `count` parts. A value that isn't in the encoded shape
 *  (e.g. written before this question had parts) lands in the first part. */
export function decodeSubAnswers(value: string, count: number): string[] {
  const parts = Array.from({ length: count }, () => '');
  if (!value) return parts;
  if (!SUB_HEADER.test(value)) {
    parts[0] = value;
    return parts;
  }
  const chunks = value.split(/\n\n(?=Question \d+:\n)/);
  for (const chunk of chunks) {
    const match = SUB_HEADER.exec(chunk);
    if (!match) continue;
    const index = Number(match[1]) - 1;
    if (index >= 0 && index < count) parts[index] = chunk.slice(match[0].length);
  }
  return parts;
}

/**
 * @description The red "(2 subquestions)" note. It belongs in the answering panel, directly above
 * the per-part tabs rendered by `SubQuestionAnswer`.
 */
export function SubQuestionNote({ count }: { count: number }): React.JSX.Element | null {
  if (count < 2) return null;
  return <p className="text-xs font-semibold text-pb-red-600">({count} subquestions)</p>;
}

export interface SubQuestionAnswerProps {
  /** How many parts the question has (2 or more). */
  readonly count: number;
  /** What the whole question is worth — shown split evenly across the parts. */
  readonly totalPoints?: number;
  /** The saved value, in the shape `encodeSubAnswers` writes. */
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly readOnly?: boolean;
  readonly fontSizePx?: number;
  /** Prefix for element ids, so two on one page don't clash. */
  readonly idPrefix?: string;
  /** Each part's own statement, from `splitSubQuestionPrompt` — shown above that part's answer
   *  box so the student doesn't have to hold every part in their head while answering one at a
   *  time. Omitted (or an empty part) falls back to just the label, today's behavior. */
  readonly prompts?: readonly string[];
}

/**
 * @description The answer area for a question with sub-questions: "Question 1 | Question 2 …" tabs,
 * each followed by an open circle that fills into a checkmark once that part has an answer, and one answer box for
 * the open part, with that part's own statement (`prompts`) shown above it when given. All parts
 * save together in one string via `encodeSubAnswers`.
 */
export function SubQuestionAnswer({
  count,
  totalPoints,
  value,
  onChange,
  readOnly = false,
  fontSizePx,
  idPrefix = 'sub',
  prompts,
}: SubQuestionAnswerProps): React.JSX.Element {
  const [active, setActive] = useState(0);
  const parts = decodeSubAnswers(value, count);
  const partPoints =
    totalPoints && totalPoints > 0 ? Math.round((totalPoints / count) * 100) / 100 : null;

  return (
    <div className="flex flex-col gap-3">
      <div role="tablist" aria-label="Sub-questions" className="flex flex-wrap gap-1.5">
        {parts.map((part, index) => {
          const selected = index === active;
          const answered = part.trim().length > 0;
          // Answered stays green even when selected — the grey selection tone only applies to an
          // unanswered tab, so picking an already-answered part never looks like it un-answered.
          const tone = answered
            ? 'border-pb-green-700 bg-pb-green-700 text-pb-surface'
            : selected
              ? 'border-pb-disabled bg-pb-disabled text-pb-ink'
              : 'border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink hover:bg-pb-surface-2';
          return (
            <button
              key={index}
              type="button"
              role="tab"
              id={`${idPrefix}-tab-${index}`}
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel`}
              onClick={() => setActive(index)}
              className={`flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-4 text-xs font-semibold transition-colors duration-150 ${tone}`}
            >
              Question {index + 1}
              {answered ? (
                <svg viewBox="0 0 20 20" fill="none" className="size-3 shrink-0" aria-hidden="true">
                  <circle cx="10" cy="10" r="10" fill="var(--pb-surface)" />
                  <path
                    d="M6.5 10.3l2.3 2.3L14 7.2"
                    stroke="var(--pb-green-700)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : (
                <span
                  aria-hidden="true"
                  className="size-3 shrink-0 rounded-full border-[1.5px] border-current"
                />
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${idPrefix}-panel`}
        aria-labelledby={`${idPrefix}-tab-${active}`}
        className="flex flex-col gap-2"
      >
        {prompts?.[active]?.trim() ? (
          <MarkdownText
            text={prompts[active]!}
            className="text-sm leading-[1.6] text-pb-ink [&_p]:whitespace-pre-line"
          />
        ) : null}
        <div className="relative">
          <textarea
            id={`${idPrefix}-answer`}
            aria-label={`Question ${active + 1}${partPoints ? ` (${partPoints} points)` : ''}`}
            value={parts[active] ?? ''}
            onChange={(event) => {
              const next = [...parts];
              next[active] = event.target.value;
              onChange(encodeSubAnswers(next));
            }}
            readOnly={readOnly}
            placeholder="Write your answer here..."
            rows={6}
            style={fontSizePx ? { fontSize: fontSizePx } : undefined}
            className="min-h-[160px] w-full resize-y rounded-xl border border-pb-border bg-pb-surface px-4 py-3 text-sm leading-[1.6] text-pb-ink outline-none transition-colors duration-150 placeholder:text-pb-faint focus:border-pb-ink"
          />
          {parts[active]?.trim() ? (
            <CircleCheckIcon className="pointer-events-none absolute top-2.5 right-2.5 size-4 text-pb-green-700" />
          ) : null}
        </div>
      </div>
    </div>
  );
}
