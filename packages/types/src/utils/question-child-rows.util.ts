import { CRITICAL_THINKING_SCORE_TIERS } from '../constants/critical-thinking-item.constant.js';
import {
  isDiagramKind,
  PRACTICAL_KINDS,
  type PracticalKindValue,
} from '../constants/practical.constant.js';
import { classifyDrawnStatement } from './drawn-sub-question.util.js';
import { isRubricValid } from './rubric.util.js';
import type { StaticRubricCriterion } from '../constants/grading-rubric.constant.js';
import type { CreateContentBankItemInput } from '../interfaces/content-bank-item.interface.js';
import type { PracticeItemContext } from '../interfaces/practice-item-context.interface.js';

const SUBQUESTIONS_MARKER = '///SUBQUESTIONS';
/** `///(1)` for a written part, `///(1:CLASS)` for a part answered by drawing that kind of diagram. */
const SUB_PART_HEADER = /\/\/\/\((\d+)(?::([A-Z_]+))?\)/g;
const SUB_ANSWER_LABEL = /^Question (\d+):[ \t]*/gm;

/** How many `///(1)`, `///(2)`… parts follow a question's `///SUBQUESTIONS` marker — 0 when it
 *  has none (a single-part question). Same convention `splitSubQuestionPrompt` (@topsprep/ui)
 *  splits on for the student view. */
export function countSubQuestionParts(questionText: string): number {
  const markerIndex = questionText.indexOf(SUBQUESTIONS_MARKER);
  if (markerIndex === -1) return 0;
  return [...questionText.slice(markerIndex).matchAll(SUB_PART_HEADER)].length;
}

/**
 * @description Per sub-question, the diagram kind the student must draw (`///(1:CLASS)`), or `null`
 * for a written part (`///(1)`). Same length as `countSubQuestionParts`; empty for a question with
 * no `///SUBQUESTIONS` block. An unknown or non-diagram kind (anything not in `PRACTICAL_KINDS`, or
 * `CODE`) reads as a written part, so a typo never turns into a canvas.
 *
 * With `infer`, an unmarked part whose own wording is a plain "draw the … diagram" request (nothing
 * asked in words alongside it) also counts as drawn, so questions written before the marker existed
 * show the canvas without being edited. Authoring checks use the default (explicit markers only).
 */
export function parseSubQuestionPartKinds(
  questionText: string,
  options: { infer?: boolean } = {},
): (PracticalKindValue | null)[] {
  const markerIndex = questionText.indexOf(SUBQUESTIONS_MARKER);
  if (markerIndex === -1) return [];
  const block = questionText.slice(markerIndex + SUBQUESTIONS_MARKER.length);
  const headers = [...block.matchAll(SUB_PART_HEADER)];
  return headers.map((match, position) => {
    const kind = match[2] as PracticalKindValue | undefined;
    if (kind) {
      return (PRACTICAL_KINDS as readonly string[]).includes(kind) && isDiagramKind(kind)
        ? kind
        : null;
    }
    if (!options.infer) return null;
    const start = match.index! + match[0].length;
    const end = headers[position + 1]?.index ?? block.length;
    return classifyDrawnStatement(block.slice(start, end)).kind;
  });
}

/** One model answer per sub-question, labelled the way the student's answer is ("Question 1: …"). */
export function joinModelAnswerParts(parts: string[]): string {
  return parts.map((text, index) => `Question ${index + 1}: ${text}`).join('\n\n');
}

/** Reverse of `joinModelAnswerParts` — `null` unless `text` is exactly `count` parts labelled
 *  "Question 1:" … "Question {count}:" in order, with nothing before the first label. */
export function splitModelAnswerParts(text: string, count: number): string[] | null {
  const labels = [...text.matchAll(SUB_ANSWER_LABEL)];
  if (labels.length !== count || text.slice(0, labels[0]?.index).trim()) return null;
  const parts: string[] = [];
  for (const [position, label] of labels.entries()) {
    if (Number(label[1]) !== position + 1) return null;
    const start = label.index! + label[0].length;
    const end = labels[position + 1]?.index ?? text.length;
    const part = text.slice(start, end).trim();
    if (!part) return null;
    parts.push(part);
  }
  return parts;
}

/** How a question points at its context block. */
export const CONTEXT_REFERENCE = '[Context]';

/** Thrown for a malformed item payload; callers map it to their own error type (the API turns it
 *  into a `BadRequestException`, the importers into a line in their error report). */
export class QuestionChildRowsError extends Error {}

/** Plain-data child rows for one `Question` — structurally what Prisma's nested `create` takes
 *  for `mcqOption`/`modelAnswer`/`contextBlock`. */
export interface QuestionChildRows {
  mcqOption?: { options: string[]; correctAnswer: string[] };
  modelAnswer?: { modelText: string[]; modelDiagramXml?: string; rubric?: StaticRubricCriterion[] };
  contextBlock?:
    | { contextType: 'TEXTCODE'; contextTextcode: string }
    | { contextType: 'IMAGE'; image: { create: { imagePath: string; altText: string } } };
  criticalThinkingScore: number | null;
  /** Set only for a Practical Playground item. */
  practicalKind?: PracticalKindValue;
}

/** Optional hooks for checks that need code the shared package cannot hold (Node-only parsers). */
export interface QuestionChildRowsOptions {
  /** Number of labelled shapes in a draw.io XML; enables the 2-shape minimum check. */
  countLabelledDiagramShapes?: (xml: string) => number;
}

/** Smallest model diagram that can grade anything: two labelled shapes. */
const MIN_MODEL_DIAGRAM_LABELLED_SHAPES = 2;

function fail(message: string): never {
  throw new QuestionChildRowsError(message);
}

function isValidCriticalThinkingScore(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    (CRITICAL_THINKING_SCORE_TIERS as readonly number[]).includes(value)
  );
}

function assertValidModelAnswerContentData(
  value: unknown,
): asserts value is { modelAnswerText: string } {
  if (!value || typeof value !== 'object') fail('Invalid content: expected a modelAnswerText');
  const record = value as Record<string, unknown>;
  if (typeof record.modelAnswerText !== 'string' || !record.modelAnswerText.trim()) {
    fail('Invalid content: expected a modelAnswerText');
  }
}

function assertValidShortAnswer(value: unknown): asserts value is { answers: string[] } {
  if (!value || typeof value !== 'object') fail('Invalid shortAnswer content');
  const record = value as Record<string, unknown>;
  if (
    !Array.isArray(record.answers) ||
    record.answers.length === 0 ||
    record.answers.some((answer) => typeof answer !== 'string' || !answer.trim())
  ) {
    fail('Invalid shortAnswer content');
  }
}

/** `undefined` (no customization — use the live default) passes untouched; otherwise the array
 *  must be well-formed and `isRubricValid` (every criterion complete, weights summing to 100). */
function assertValidRubric(value: unknown): asserts value is StaticRubricCriterion[] | undefined {
  if (value === undefined) return;
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.some(
      (row) =>
        !row ||
        typeof row !== 'object' ||
        typeof (row as Record<string, unknown>).id !== 'string' ||
        typeof (row as Record<string, unknown>).label !== 'string' ||
        typeof (row as Record<string, unknown>).weightPercent !== 'number' ||
        typeof (row as Record<string, unknown>).levels !== 'object',
    )
  ) {
    fail('Invalid rubric: expected criteria with an id, label, weightPercent, and levels');
  }
  if (!isRubricValid(value as StaticRubricCriterion[])) {
    fail('Invalid rubric: every criterion must be complete and weights must sum to exactly 100');
  }
}

function assertValidContext(value: unknown): asserts value is PracticeItemContext | null {
  if (value === null || value === undefined) return;
  if (typeof value !== 'object') fail('Invalid context block');
  const record = value as Record<string, unknown>;
  if (record.type === 'text') {
    if (typeof record.markdown !== 'string' || !record.markdown.trim()) {
      fail('Invalid context block');
    }
    return;
  }
  if (record.type === 'image') {
    // A site path or an http(s) URL — nothing else is a safe `<img src>`; alt text is required.
    // Plain http:// is only ever actually reached in local dev, where the API itself (and so the
    // Content Bank image proxy route's own URL) has no TLS cert.
    if (typeof record.imageUrl !== 'string' || !/^(\/[^/]|https?:\/\/)/.test(record.imageUrl)) {
      fail('Invalid context block');
    }
    if (typeof record.altText !== 'string' || !record.altText.trim()) {
      fail('Invalid context block');
    }
    return;
  }
  fail('Invalid context block');
}

function buildContextBlockCreate(
  context: PracticeItemContext | null,
): QuestionChildRows['contextBlock'] {
  assertValidContext(context);
  if (!context) return undefined;
  if (context.type === 'text') {
    return { contextType: 'TEXTCODE', contextTextcode: context.markdown };
  }
  return {
    contextType: 'IMAGE',
    image: { create: { imagePath: context.imageUrl, altText: context.altText } },
  };
}

/** A context block and a "[Context]" mention in the question text come together or not at all. */
function assertContextReference(question: string, context: PracticeItemContext | null): void {
  const mentionsContext = question.includes(CONTEXT_REFERENCE);
  if (context && !mentionsContext) {
    fail(
      `A question with a context block must refer to it as "${CONTEXT_REFERENCE}" in the question text`,
    );
  }
  if (!context && mentionsContext) {
    fail(`The question refers to "${CONTEXT_REFERENCE}" but has no context block`);
  }
}

/** `ModelAnswer.modelText` for a Description/Critical Thinking item: one entry per sub-question. */
function buildModelText(
  question: string,
  modelAnswerText: string,
  options: QuestionChildRowsOptions = {},
): string[] {
  const partCount = countSubQuestionParts(question);
  if (partCount <= 1) return [modelAnswerText];
  const parts = splitModelAnswerParts(modelAnswerText, partCount);
  if (!parts) {
    fail(
      `The question has ${partCount} sub-questions, so the model answer needs ${partCount} parts labelled "Question 1:" to "Question ${partCount}:"`,
    );
  }
  // A part the student answers by drawing keeps its model diagram's draw.io XML as that part's
  // model answer (same place a written part keeps its model text).
  parseSubQuestionPartKinds(question).forEach((kind, index) => {
    if (!kind) return;
    const xml = parts[index]!;
    if (!xml.includes('<mxGraphModel') && !xml.includes('<mxfile')) {
      fail(`Sub-question ${index + 1} is a diagram part, so its model answer must be draw.io XML`);
    }
    if (
      options.countLabelledDiagramShapes &&
      options.countLabelledDiagramShapes(xml) < MIN_MODEL_DIAGRAM_LABELLED_SHAPES
    ) {
      fail(
        `The model diagram of sub-question ${index + 1} needs at least ${MIN_MODEL_DIAGRAM_LABELLED_SHAPES} labelled shapes`,
      );
    }
  });
  return parts;
}

function buildPracticalChildRows(
  input: CreateContentBankItemInput,
  practicalKind: PracticalKindValue,
  contextBlock: QuestionChildRows['contextBlock'],
  options: QuestionChildRowsOptions,
): QuestionChildRows {
  if (!isValidCriticalThinkingScore(input.criticalThinkingScore)) {
    fail(`criticalThinkingScore must be one of ${CRITICAL_THINKING_SCORE_TIERS.join(', ')}`);
  }
  if (input.criticalThinking) assertValidModelAnswerContentData(input.criticalThinking);
  const modelText = input.criticalThinking ? [input.criticalThinking.modelAnswerText] : [];

  if (!isDiagramKind(practicalKind)) {
    if (input.modelDiagramXml !== undefined) fail('A code item cannot have a modelDiagramXml');
    if (modelText.length === 0) fail('A code item needs its model code in criticalThinking');
    return {
      modelAnswer: { modelText },
      practicalKind,
      contextBlock,
      criticalThinkingScore: input.criticalThinkingScore,
    };
  }

  const xml = input.modelDiagramXml;
  if (typeof xml !== 'string' || !xml.trim()) fail('A diagram item needs a modelDiagramXml');
  if (
    options.countLabelledDiagramShapes &&
    options.countLabelledDiagramShapes(xml) < MIN_MODEL_DIAGRAM_LABELLED_SHAPES
  ) {
    fail(`The model diagram needs at least ${MIN_MODEL_DIAGRAM_LABELLED_SHAPES} labelled shapes`);
  }
  return {
    modelAnswer: { modelText, modelDiagramXml: xml },
    practicalKind,
    contextBlock,
    criticalThinkingScore: input.criticalThinkingScore,
  };
}

/**
 * @description Builds the type-specific child rows (`mcqOption`/`modelAnswer`/`contextBlock`,
 * critical-thinking score, practical kind) from a create request. Single source of truth shared
 * by the Content Bank API and the private simulation-exam importer. Throws
 * `QuestionChildRowsError` on a missing/malformed payload for the chosen `type`.
 */
export function buildQuestionChildRows(
  input: CreateContentBankItemInput,
  options: QuestionChildRowsOptions = {},
): QuestionChildRows {
  const contextBlock = buildContextBlockCreate(input.context ?? null);
  assertContextReference(input.question, input.context ?? null);
  if (
    (input.practicalKind || input.modelDiagramXml !== undefined) &&
    input.type !== 'critical-thinking'
  ) {
    fail('practicalKind and modelDiagramXml are only valid on critical-thinking items');
  }

  switch (input.type) {
    case 'multiple-choice': {
      if (!input.options || input.options.length < 2 || !input.correctAnswer) {
        fail('Multiple-choice items need at least 2 options and a correctAnswer');
      }
      return {
        mcqOption: { options: input.options, correctAnswer: [input.correctAnswer] },
        contextBlock,
        criticalThinkingScore: null,
      };
    }
    case 'short-answer': {
      if (!input.shortAnswer) fail('Short-answer items need shortAnswer content');
      assertValidShortAnswer(input.shortAnswer);
      return {
        mcqOption: { options: [], correctAnswer: input.shortAnswer.answers },
        contextBlock,
        criticalThinkingScore: null,
      };
    }
    case 'description': {
      if (!input.description) fail('Description items need description content');
      assertValidModelAnswerContentData(input.description);
      assertValidRubric(input.description.rubric);
      return {
        modelAnswer: {
          modelText: buildModelText(input.question, input.description.modelAnswerText, options),
          ...(input.description.rubric ? { rubric: input.description.rubric } : {}),
        },
        contextBlock,
        criticalThinkingScore: null,
      };
    }
    case 'critical-thinking': {
      if (input.practicalKind) {
        return buildPracticalChildRows(input, input.practicalKind, contextBlock, options);
      }
      if (input.modelDiagramXml !== undefined) {
        fail('modelDiagramXml is only valid with a diagram practicalKind');
      }
      if (!input.criticalThinking) fail('Critical-thinking items need criticalThinking content');
      assertValidModelAnswerContentData(input.criticalThinking);
      assertValidRubric(input.criticalThinking.rubric);
      if (!isValidCriticalThinkingScore(input.criticalThinkingScore)) {
        fail(`criticalThinkingScore must be one of ${CRITICAL_THINKING_SCORE_TIERS.join(', ')}`);
      }
      return {
        modelAnswer: {
          modelText: buildModelText(
            input.question,
            input.criticalThinking.modelAnswerText,
            options,
          ),
          ...(input.criticalThinking.rubric ? { rubric: input.criticalThinking.rubric } : {}),
        },
        contextBlock,
        criticalThinkingScore: input.criticalThinkingScore,
      };
    }
  }
}
