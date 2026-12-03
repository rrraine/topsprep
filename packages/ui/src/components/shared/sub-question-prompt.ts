import { parseSubQuestionPartKinds, type PracticalKindValue } from '@topsprep/types';

// --- Sub-question prompts (the content bank's `///SUBQUESTIONS` block) -------------------------

const SUBQUESTIONS_MARKER = '///SUBQUESTIONS';
// `///(1)` (a written part) or `///(1:CLASS)` (a part answered by drawing that kind of diagram).
const SUB_PART_HEADER = /\/\/\/\((\d+)(?::[A-Z_]+)?\)\s*\n?/g;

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

/** A part label at the start of a line: "(a)", "a)", "(1)", "1)" or "1.", then a space. */
const INLINE_PART_LABEL = /^[ \t]*(?:\(([a-z]|\d{1,2})\)|([a-z]|\d{1,2})[).])[ \t]+/gim;

/** 0-based position of a part label: a/1 → 0, b/2 → 1 … `null` for anything else. */
function inlineLabelIndex(label: string): number | null {
  const lower = label.toLowerCase();
  if (/^[a-z]$/.test(lower)) return lower.charCodeAt(0) - 97;
  const value = Number(lower);
  return Number.isInteger(value) && value > 0 ? value - 1 : null;
}

/**
 * @description Splits a multi-part prompt written before the `///SUBQUESTIONS` convention, whose
 * parts are lines labelled "(a) … (b) …" or "1. … 2. …", into the stem and one statement per
 * part. Only splits when exactly `count` consecutive labels of one scheme, starting at the first
 * (a or 1), are found; anything else returns `null` and the prompt is shown unsplit. A part runs
 * until the next label (the last one to the end of the prompt).
 */
export function splitInlineSubQuestions(
  prompt: string,
  count: number,
): { stem: string; parts: string[] } | null {
  if (count < 2) return null;
  const labels = [...prompt.matchAll(INLINE_PART_LABEL)].map((match) => {
    const raw = match[1] ?? match[2] ?? '';
    return {
      start: match.index ?? 0,
      end: (match.index ?? 0) + match[0].length,
      index: inlineLabelIndex(raw),
      numeric: /^\d/.test(raw),
    };
  });
  const first = labels.findIndex((label) => label.index === 0);
  if (first === -1) return null;
  const run = [labels[first]!];
  for (const label of labels.slice(first + 1)) {
    const previous = run[run.length - 1]!;
    if (label.numeric !== previous.numeric || label.index !== (previous.index ?? -2) + 1) continue;
    run.push(label);
  }
  if (run.length !== count) return null;
  const parts = run.map((label, position) =>
    prompt.slice(label.end, run[position + 1]?.start ?? prompt.length).trim(),
  );
  if (parts.some((part) => part.length === 0)) return null;
  return { stem: prompt.slice(0, run[0]!.start).trim(), parts };
}

/**
 * @description What a question screen shows where: `stem` goes in the main question box (with
 * the red "(N subquestions)" label and the Example), and each of `parts` only under its own
 * "Question 1 | Question 2" button, above that part's answer box — so no part's statement is ever
 * repeated in the main box. Parts come from the `///SUBQUESTIONS` block, or — for an older
 * multi-part prompt without it — from "(a)/(b)" or "1./2." labelled lines. A single-part question
 * (`subQuestionCount` 0 or 1) has no tabs, so anything authored under a marker is folded back
 * into its stem rather than dropped or shown as the raw `///` markup.
 */
export function splitPromptForDisplay(
  prompt: string,
  subQuestionCount: number,
): { stem: string; parts: string[] } {
  const split = splitSubQuestionPrompt(prompt);
  if (subQuestionCount > 1) {
    if (split.parts.length > 0) return split;
    return splitInlineSubQuestions(split.stem, subQuestionCount) ?? split;
  }
  if (split.parts.length === 0) return { stem: split.stem, parts: [] };
  return { stem: [split.stem, ...split.parts].filter(Boolean).join('\n\n'), parts: [] };
}

/**
 * @description The diagram kind each sub-question is drawn as (`///(1:CLASS)`, or — unless
 * `infer` is turned off — an unmarked part that plainly asks to draw one), or `null` for a
 * written part — exactly `count` entries, or an empty array when the prompt has no drawn part (or
 * its markers don't match `count`), so a written-only question changes nothing.
 */
export function subQuestionKindsForDisplay(
  prompt: string,
  count: number,
  options: { infer?: boolean } = { infer: true },
): (PracticalKindValue | null)[] {
  if (count < 2) return [];
  const kinds = parseSubQuestionPartKinds(prompt, options);
  return kinds.length === count && kinds.some((kind) => kind !== null) ? kinds : [];
}
