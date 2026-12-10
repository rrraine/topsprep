import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { QuestionType, type PracticalKind, type Prisma } from '@topsprep/db';
import {
  CODE_ANSWER_MAX_CHARS,
  DIAGRAM_ANSWER_MAX_CHARS,
  DESCRIPTIVE_MAX_WORDS,
  DESCRIPTIVE_POINTS,
  joinModelAnswerParts,
  MCQ_POINTS,
  parseSubQuestionPartKinds,
  isCodeBlankItem,
  PRACTICAL_CODE_LANGUAGES,
  SHORT_ANSWER_POINTS,
  validateFreeTextResponse,
  type CriticalThinkingContentData,
  type DescriptiveContentData,
  type ItemAnswerReveal,
  type McqContentData,
  type PracticalCodeLanguage,
  type PracticalKindValue,
  type PracticeItemAnswer,
  type ShortAnswerContentData,
  type StaticRubricCriterion,
  type StudentItemContent,
} from '@topsprep/types';
import { parseDrawioXml } from './drawio.util.js';

// Sub-question helpers live in @topsprep/types (shared with the importers).
export {
  countSubQuestionParts,
  joinModelAnswerParts,
  splitModelAnswerParts,
} from '@topsprep/types';

// Every cap sits under Express's default 100kb JSON body limit (main.ts sets no override), so an
// over-long answer gets this module's clear 400 rather than an opaque 413 from the body parser.
const MAX_TEXT_ANSWER_CHARS = 10_000;
const MAX_SHORT_ANSWER_ENTRIES = 20;
const MAX_SHORT_ANSWER_ENTRY_CHARS = 500;
// An option is its own text now (no separate short id) — bounded the same as the admin DTO's
// `McqOptionDto.text`, not the old 4-char letter-id cap.
const MAX_SELECTED_OPTION_CHARS = 2_000;

/** A question's content, narrowed by its `QuestionType` — the grader's view (answer keys
 *  intact). Reads from `MCQOption`/`ModelAnswer`, not a single JSON blob. */
export type GradableContent =
  | { type: 'multiple-choice'; data: McqContentData }
  /** `score` is set only for a fill-in-the-blank code item (a `CRITICAL_THINKING` question), which
   *  is worth its own {40,60,80,100} tier instead of `SHORT_ANSWER_POINTS`. */
  | { type: 'short-answer'; data: ShortAnswerContentData; score?: number }
  | { type: 'description'; data: DescriptiveContentData }
  /** `score` is `Question.criticalThinkingScore` — a dedicated column, not part of the stored
   *  content array. */
  | { type: 'critical-thinking'; data: CriticalThinkingContentData; score: number }
  /** A Practical Playground UML/ERD/flowchart item — stored as a `CRITICAL_THINKING` question with
   *  a `practicalKind`; `score` is `Question.criticalThinkingScore`. */
  | {
      type: 'diagram';
      data: { modelDiagramXml: string; practicalKind: PracticalKindValue };
      score: number;
    }
  /** A Practical Playground code item (`practicalKind` `CODE`); `modelCode` is `modelText[0]`. */
  | { type: 'code'; data: { modelCode: string }; score: number };

/** The DB row shape `readGradableContent` needs — `ContentBankService` selects exactly this via
 *  `include: { mcqOption: true, modelAnswer: true }`. */
export interface QuestionContentRow {
  type: QuestionType;
  criticalThinkingScore: number | null;
  practicalKind: PracticalKind | null;
  /** The question's own text — read (when present) for the `///(N:KIND)` sub-question markers. */
  questionText?: string;
  mcqOption: { options: string[]; correctAnswer: string[] } | null;
  modelAnswer: {
    modelText: string[];
    modelDiagramXml: string | null;
    /** Optional so existing fixtures/callers that predate this field still type-check; a real DB
     *  row always has it (possibly `null`) once `ModelAnswer.rubric` is selected. */
    rubric?: Prisma.JsonValue | null;
  } | null;
}

/**
 * @description An option is its own text everywhere downstream (grading compares the picked option
 * text; the UI highlights by text), but the bulk-imported bank stores the MCQ key as the option's
 * letter (`"B"`). Resolves a single-letter key (`A`–`Z`, case-insensitive) to the option at that
 * position; a key that already is an option's text — or doesn't map to any option — is returned
 * unchanged.
 */
export function resolveMcqAnswerText(options: string[], key: string): string {
  if (options.includes(key)) return key;
  const trimmed = key.trim();
  if (/^[A-Za-z]$/.test(trimmed)) {
    const byLetter = options[trimmed.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0)];
    if (byLetter !== undefined) return byLetter;
  }
  return key;
}

/** `ModelAnswer.rubric` → `StaticRubricCriterion[]`, or `undefined` for `null`/absent (grade
 *  against the live `DESCRIPTIVE_RUBRIC` default). Trusts the stored shape the same way the rest
 *  of this file trusts `ContentBankService.createItem`'s write-side validation
 *  (`assertValidRubric`), rather than re-validating it on every read. */
function storedRubric(
  value: Prisma.JsonValue | null | undefined,
): StaticRubricCriterion[] | undefined {
  if (value === null || value === undefined) return undefined;
  return value as unknown as StaticRubricCriterion[];
}

/** The per-part diagram kinds of a multi-part item — `undefined` when no part is drawn, so every
 *  written-only item keeps its exact old shape. */
function drawnPartKinds(
  row: QuestionContentRow,
  partCount: number,
): { partKinds: (PracticalKindValue | null)[] } | Record<string, never> {
  if (partCount < 2 || !row.questionText) return {};
  const kinds = parseSubQuestionPartKinds(row.questionText, { infer: true });
  if (kinds.length !== partCount || kinds.every((kind) => kind === null)) return {};
  return { partKinds: kinds };
}

/**
 * @description Narrows a question's `MCQOption`/`ModelAnswer` row into a typed `GradableContent`
 * by its `QuestionType`. Trusts the detailed shape (`ContentBankService.createItem` validated it
 * on write) but checks the fields a grader dereferences, so a malformed legacy row fails loudly
 * here — as a 500, since it's bad server data, never the student's fault — instead of
 * mis-grading. `MCQOption` now backs both `MULTIPLE_CHOICE` (`options` set, one `correctAnswer`)
 * and `SHORT_ANSWER` (`options` empty, one `correctAnswer` entry per blank named in the question
 * text); `ModelAnswer` backs only `DESCRIPTIVE`/`CRITICAL_THINKING`.
 */
export function readGradableContent(row: QuestionContentRow): GradableContent {
  const malformed = (): never => {
    throw new InternalServerErrorException('Question content is malformed');
  };

  switch (row.type) {
    case QuestionType.MULTIPLE_CHOICE: {
      const mcq = row.mcqOption;
      if (!mcq || mcq.options.length === 0 || mcq.correctAnswer.length !== 1) {
        return malformed();
      }
      return {
        type: 'multiple-choice',
        data: {
          options: mcq.options,
          answer: resolveMcqAnswerText(mcq.options, mcq.correctAnswer[0]!),
        },
      };
    }
    case QuestionType.SHORT_ANSWER: {
      const mcq = row.mcqOption;
      if (!mcq || mcq.correctAnswer.length === 0) return malformed();
      return { type: 'short-answer', data: { answers: mcq.correctAnswer } };
    }
    case QuestionType.DESCRIPTIVE: {
      const modelText = row.modelAnswer?.modelText;
      if (!modelText || modelText.length === 0) return malformed();
      const rubric = storedRubric(row.modelAnswer?.rubric);
      if (modelText.length > 1) {
        // One model answer per sub-question — `modelAnswerParts` grades each part against its own
        // entry with its own AI call; `modelAnswerText` stays the label-joined blob for the
        // post-attempt reveal ("Question 1: …").
        return {
          type: 'description',
          data: {
            modelAnswerText: joinModelAnswerParts(modelText),
            subQuestionCount: modelText.length,
            modelAnswerParts: modelText,
            ...drawnPartKinds(row, modelText.length),
            ...(rubric ? { rubric } : {}),
          },
        };
      }
      return {
        type: 'description',
        data: { modelAnswerText: modelText[0]!, ...(rubric ? { rubric } : {}) },
      };
    }
    case QuestionType.CRITICAL_THINKING: {
      if (row.practicalKind) {
        const score = row.criticalThinkingScore;
        if (typeof score !== 'number') return malformed();
        if (row.practicalKind === 'CODE') {
          // Two or more model-answer entries = a fill-in-the-blank item: one accepted answer per
          // blank, answered with one text box per blank like Short Answer. A full-program item
          // keeps its model source in the single entry `modelText[0]`.
          const blankAnswers = row.modelAnswer?.modelText ?? [];
          if (isCodeBlankItem(row.practicalKind, blankAnswers)) {
            if (blankAnswers.some((answer) => answer.trim().length === 0)) return malformed();
            return {
              type: 'short-answer',
              data: { answers: blankAnswers, codeBlanks: true },
              score,
            };
          }
          const modelCode = row.modelAnswer?.modelText[0];
          if (!modelCode || modelCode.trim().length === 0) return malformed();
          return { type: 'code', data: { modelCode }, score };
        }
        const modelDiagramXml = row.modelAnswer?.modelDiagramXml;
        if (!modelDiagramXml || modelDiagramXml.trim().length === 0) return malformed();
        return {
          type: 'diagram',
          data: { modelDiagramXml, practicalKind: row.practicalKind },
          score,
        };
      }
      const modelText = row.modelAnswer?.modelText;
      if (!modelText || modelText.length === 0 || typeof row.criticalThinkingScore !== 'number') {
        return malformed();
      }
      const ctRubric = storedRubric(row.modelAnswer?.rubric);
      if (modelText.length > 1) {
        // Same convention as Descriptive above: one model answer per sub-question, each graded
        // against its own entry with its own AI call.
        return {
          type: 'critical-thinking',
          data: {
            modelAnswerText: joinModelAnswerParts(modelText),
            subQuestionCount: modelText.length,
            modelAnswerParts: modelText,
            ...drawnPartKinds(row, modelText.length),
            ...(ctRubric ? { rubric: ctRubric } : {}),
          },
          score: row.criticalThinkingScore,
        };
      }
      return {
        type: 'critical-thinking',
        data: { modelAnswerText: modelText[0]!, ...(ctRubric ? { rubric: ctRubric } : {}) },
        score: row.criticalThinkingScore,
      };
    }
  }
}

/** Points an item is worth — fixed for MCQ (5) / short-answer (10) / description (30), admin-set
 *  {40,60,80,100} for Critical Thinking. */
export function maxPointsFor(content: GradableContent): number {
  switch (content.type) {
    case 'multiple-choice':
      return MCQ_POINTS;
    case 'short-answer':
      return content.score ?? SHORT_ANSWER_POINTS;
    case 'description':
      return DESCRIPTIVE_POINTS;
    case 'critical-thinking':
    case 'diagram':
    case 'code':
      return content.score;
  }
}

/**
 * @description The student-safe projection — strips every answer key before an item leaves the
 * server: MCQ `answer`, Short Answer's accepted answers, the rubric model answers.
 */
export function toStudentItemContent(content: GradableContent): StudentItemContent {
  switch (content.type) {
    case 'multiple-choice':
      return { type: 'multiple-choice', options: content.data.options };
    case 'short-answer':
      return { type: 'short-answer', requiredCount: content.data.answers.length };
    case 'description':
      return {
        type: 'description',
        maxWords: DESCRIPTIVE_MAX_WORDS,
        ...(content.data.subQuestionCount
          ? { subQuestionCount: content.data.subQuestionCount }
          : {}),
      };
    case 'critical-thinking':
      return {
        type: 'critical-thinking',
        maxWords: DESCRIPTIVE_MAX_WORDS,
        totalScore: content.score,
        ...(content.data.subQuestionCount
          ? { subQuestionCount: content.data.subQuestionCount }
          : {}),
      };
    case 'diagram':
      return {
        type: 'diagram',
        practicalKind: content.data.practicalKind,
        totalScore: content.score,
      };
    case 'code':
      return { type: 'code', practicalKind: 'CODE', totalScore: content.score };
  }
}

/** The answer key shown after a Zen/Targeted response. */
export function toAnswerReveal(content: GradableContent): ItemAnswerReveal {
  const reveal: ItemAnswerReveal = {
    correctOptionId: null,
    acceptedAnswers: [],
    modelAnswer: null,
    modelDiagramXml: null,
  };
  switch (content.type) {
    case 'multiple-choice':
      return { ...reveal, correctOptionId: content.data.answer };
    case 'short-answer':
      return { ...reveal, acceptedAnswers: content.data.answers };
    case 'description':
      return { ...reveal, modelAnswer: content.data.modelAnswerText };
    case 'critical-thinking':
      return { ...reveal, modelAnswer: content.data.modelAnswerText };
    case 'diagram':
      return { ...reveal, modelDiagramXml: content.data.modelDiagramXml };
    case 'code':
      return { ...reveal, modelAnswer: content.data.modelCode };
  }
}

/** The 0-based sub-questions answered by drawing, for `validateFreeTextResponse`. */
export function drawnPartSet(
  data: DescriptiveContentData | CriticalThinkingContentData,
): ReadonlySet<number> | undefined {
  if (!data.partKinds) return undefined;
  return new Set(data.partKinds.flatMap((kind, index) => (kind ? [index] : [])));
}

/** A drawn diagram: draw.io XML with at least one shape — a blank canvas has none. */
export function isDiagramNonBlank(xml: string): boolean {
  return (
    (xml.includes('<mxGraphModel') || xml.includes('<mxfile')) &&
    parseDrawioXml(xml).nodes.length >= 1
  );
}

/** Code with at least one non-empty line that isn't purely a line comment (`#` or `//`). */
export function isCodeNonBlank(code: string): boolean {
  return code.split(/\r?\n/).some((line) => {
    const trimmed = line.trim();
    return trimmed.length > 0 && !trimmed.startsWith('#') && !trimmed.startsWith('//');
  });
}

/**
 * @description Deterministic pre-AI gate for a Description/Critical Thinking answer — `false`
 * means `GradingService.grade` will reject it (0 points, no AI call) without needing to run the
 * check twice, so callers that charge the per-account AI-grading budget *before* grading (see
 * `StudentService.submitPracticeResponse`) can skip the charge on an answer this short. Always
 * `true` for every other item type (nothing to validate).
 */
export function isFreeTextResponseValid(
  content: GradableContent,
  answer: PracticeItemAnswer,
): boolean {
  if (content.type === 'description' && answer.type === 'description') {
    return validateFreeTextResponse(
      answer.text,
      content.data.subQuestionCount,
      drawnPartSet(content.data),
    ).valid;
  }
  if (content.type === 'critical-thinking' && answer.type === 'critical-thinking') {
    return validateFreeTextResponse(
      answer.text,
      content.data.subQuestionCount,
      drawnPartSet(content.data),
    ).valid;
  }
  if (content.type === 'diagram' && answer.type === 'diagram') return isDiagramNonBlank(answer.xml);
  if (content.type === 'code' && answer.type === 'code') return isCodeNonBlank(answer.code);
  return true;
}

/**
 * @description How many of a Description/Critical Thinking answer's subquestions clear the
 * deterministic floor and will actually reach the AI — `GradingService` now grades only those
 * parts (an invalid one is scored 0 without blocking the rest), so the AI-grading budget should
 * charge the same count, not an all-or-nothing charge for the whole response. `0` means the
 * response won't spend any AI budget at all. Always `0` for a non-free-text answer (never
 * consulted — `mayCallAi`-style callers gate on content type first).
 */
export function validFreeTextPartCount(
  content: GradableContent,
  answer: PracticeItemAnswer,
): number {
  if (content.type === 'description' && answer.type === 'description') {
    return validateFreeTextResponse(
      answer.text,
      content.data.subQuestionCount,
      drawnPartSet(content.data),
    ).parts.filter((part) => part.error === null).length;
  }
  if (content.type === 'critical-thinking' && answer.type === 'critical-thinking') {
    return validateFreeTextResponse(
      answer.text,
      content.data.subQuestionCount,
      drawnPartSet(content.data),
    ).parts.filter((part) => part.error === null).length;
  }
  if (
    isFreeTextResponseValid(content, answer) &&
    (content.type === 'diagram' || content.type === 'code')
  ) {
    return 1;
  }
  return 0;
}

/** A written answer stays under `MAX_TEXT_ANSWER_CHARS`; an item with a drawn part also carries
 *  that part's draw.io XML, so it gets the diagram size instead (still under the body limit). */
function textAnswerLimit(data: DescriptiveContentData | CriticalThinkingContentData): number {
  return data.partKinds?.some((kind) => kind !== null)
    ? DIAGRAM_ANSWER_MAX_CHARS
    : MAX_TEXT_ANSWER_CHARS;
}

function boundedString(value: unknown, field: string, maxChars: number): string {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new BadRequestException(`answer.${field} must be a non-empty string`);
  }
  if (value.length > maxChars) {
    throw new BadRequestException(`answer.${field} must be at most ${maxChars} characters`);
  }
  return value;
}

/**
 * @description Validates a raw `answer` body against the item it answers and narrows it to the
 * matching `PracticeItemAnswer` member. Rejects (400) an answer whose `type` doesn't match the
 * item — a Description essay can't be submitted against an MCQ item.
 */
export function parsePracticeItemAnswer(
  content: GradableContent,
  raw: Record<string, unknown>,
): PracticeItemAnswer {
  if (raw.type !== content.type) {
    throw new BadRequestException(`answer.type must be "${content.type}" for this item`);
  }

  switch (content.type) {
    case 'multiple-choice':
      return {
        type: 'multiple-choice',
        selectedOptionId: boundedString(
          raw.selectedOptionId,
          'selectedOptionId',
          MAX_SELECTED_OPTION_CHARS,
        ),
      };
    case 'short-answer': {
      const entries = raw.answers;
      const expected = content.data.answers.length;
      if (
        !Array.isArray(entries) ||
        entries.length === 0 ||
        entries.length > Math.min(expected, MAX_SHORT_ANSWER_ENTRIES) ||
        entries.some(
          (entry) => typeof entry !== 'string' || entry.length > MAX_SHORT_ANSWER_ENTRY_CHARS,
        )
      ) {
        throw new BadRequestException(
          `answer.answers must be 1-${expected} strings (one per blank) of at most ${MAX_SHORT_ANSWER_ENTRY_CHARS} characters`,
        );
      }
      return { type: 'short-answer', answers: entries as string[] };
    }
    case 'description':
      return {
        type: 'description',
        text: boundedString(raw.text, 'text', textAnswerLimit(content.data)),
      };
    case 'critical-thinking':
      return {
        type: 'critical-thinking',
        text: boundedString(raw.text, 'text', textAnswerLimit(content.data)),
      };
    case 'diagram': {
      const xml = boundedString(raw.xml, 'xml', DIAGRAM_ANSWER_MAX_CHARS);
      // Only draw.io XML may reach the grader's prompt — arbitrary prose is rejected up front.
      if (!xml.includes('<mxGraphModel') && !xml.includes('<mxfile')) {
        throw new BadRequestException('answer.xml must be a draw.io diagram');
      }
      return { type: 'diagram', xml };
    }
    case 'code': {
      const language = raw.language;
      if (!PRACTICAL_CODE_LANGUAGES.includes(language as PracticalCodeLanguage)) {
        throw new BadRequestException(
          `answer.language must be one of ${PRACTICAL_CODE_LANGUAGES.join(', ')}`,
        );
      }
      return {
        type: 'code',
        code: boundedString(raw.code, 'code', CODE_ANSWER_MAX_CHARS),
        language: language as PracticalCodeLanguage,
      };
    }
  }
}
