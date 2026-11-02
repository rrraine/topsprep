import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { QuestionType } from '@topsprep/db';
import {
  DESCRIPTIVE_MAX_WORDS,
  DESCRIPTIVE_POINTS,
  MCQ_POINTS,
  SHORT_ANSWER_POINTS,
  WRITTEN_SHORT_ANSWER_MAX_WORDS,
  type CriticalThinkingContentData,
  type DescriptiveContentData,
  type ItemAnswerReveal,
  type McqContentData,
  type PracticeItemAnswer,
  type ShortAnswerContentData,
  type StudentItemContent,
} from '@topsprep/types';

// Every cap sits under Express's default 100kb JSON body limit (main.ts sets no override), so an
// over-long answer gets this module's clear 400 rather than an opaque 413 from the body parser.
const MAX_TEXT_ANSWER_CHARS = 10_000;
const MAX_SHORT_ANSWER_ENTRIES = 20;
const MAX_SHORT_ANSWER_ENTRY_CHARS = 500;
const MAX_OPTION_ID_CHARS = 4;

/** A question's content, narrowed by its `QuestionType` — the grader's view (answer keys
 *  intact). Reads from `MCQOption`/`ModelAnswer`, not a single JSON blob. */
export type GradableContent =
  | { type: 'multiple-choice'; data: McqContentData }
  | { type: 'short-answer'; data: ShortAnswerContentData }
  | { type: 'description'; data: DescriptiveContentData }
  /** `score` is `Question.criticalThinkingScore` — a dedicated column, not part of the stored
   *  JSON content. */
  | { type: 'critical-thinking'; data: CriticalThinkingContentData; score: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/** The DB row shape `readGradableContent` needs — `ContentBankService` selects exactly this via
 *  `include: { mcqOption: true, modelAnswer: true }`. */
export interface QuestionContentRow {
  type: QuestionType;
  criticalThinkingScore: number | null;
  mcqOption: { options: unknown; correctAnswer: string } | null;
  modelAnswer: { modelText: unknown } | null;
}

/**
 * @description Narrows a question's `MCQOption`/`ModelAnswer` row into a typed `GradableContent`
 * by its `QuestionType`. Trusts the detailed shape (`ContentBankService.createItem` validated it
 * on write) but checks the fields a grader dereferences, so a malformed legacy row fails loudly
 * here — as a 500, since it's bad server data, never the student's fault — instead of
 * mis-grading.
 */
export function readGradableContent(row: QuestionContentRow): GradableContent {
  const malformed = (): never => {
    throw new InternalServerErrorException('Question content is malformed');
  };

  switch (row.type) {
    case QuestionType.MULTIPLE_CHOICE: {
      const mcq = row.mcqOption;
      if (!mcq || !Array.isArray(mcq.options) || typeof mcq.correctAnswer !== 'string') {
        return malformed();
      }
      return {
        type: 'multiple-choice',
        data: { options: mcq.options as McqContentData['options'], answer: mcq.correctAnswer },
      };
    }
    case QuestionType.SHORT_ANSWER: {
      const data = row.modelAnswer?.modelText;
      if (!isRecord(data)) return malformed();
      const valid =
        (data.subtype === 'IDENTIFICATION' &&
          typeof data.requiredCount === 'number' &&
          Array.isArray(data.answers)) ||
        (data.subtype === 'WRITTEN' && typeof data.modelAnswerText === 'string');
      if (!valid) return malformed();
      return { type: 'short-answer', data: data as unknown as ShortAnswerContentData };
    }
    case QuestionType.DESCRIPTIVE: {
      const data = row.modelAnswer?.modelText;
      if (
        !isRecord(data) ||
        typeof data.leniencyLevel !== 'string' ||
        typeof data.modelAnswerText !== 'string'
      ) {
        return malformed();
      }
      return { type: 'description', data: data as unknown as DescriptiveContentData };
    }
    case QuestionType.CRITICAL_THINKING: {
      const data = row.modelAnswer?.modelText;
      if (
        !isRecord(data) ||
        typeof data.leniencyLevel !== 'string' ||
        typeof data.modelAnswerText !== 'string' ||
        typeof row.criticalThinkingScore !== 'number'
      ) {
        return malformed();
      }
      return {
        type: 'critical-thinking',
        data: data as unknown as CriticalThinkingContentData,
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
      return SHORT_ANSWER_POINTS;
    case 'description':
      return DESCRIPTIVE_POINTS;
    case 'critical-thinking':
      return content.score;
  }
}

/**
 * @description The student-safe projection — strips every answer key before an item leaves the
 * server: MCQ `answer`, Identification `answers`, Written's model answer text.
 */
export function toStudentItemContent(content: GradableContent): StudentItemContent {
  switch (content.type) {
    case 'multiple-choice':
      return {
        type: 'multiple-choice',
        options: content.data.options.map(({ id, text }) => ({ id, text })),
      };
    case 'short-answer':
      return content.data.subtype === 'IDENTIFICATION'
        ? {
            type: 'short-answer',
            subtype: 'IDENTIFICATION',
            requiredCount: content.data.requiredCount,
          }
        : { type: 'short-answer', subtype: 'WRITTEN', maxWords: WRITTEN_SHORT_ANSWER_MAX_WORDS };
    case 'description':
      return { type: 'description', maxWords: DESCRIPTIVE_MAX_WORDS };
    case 'critical-thinking':
      return {
        type: 'critical-thinking',
        maxWords: DESCRIPTIVE_MAX_WORDS,
        totalScore: content.score,
      };
  }
}

/** The answer key shown after a Zen/Targeted response. */
export function toAnswerReveal(content: GradableContent): ItemAnswerReveal {
  const reveal: ItemAnswerReveal = {
    correctOptionId: null,
    acceptedAnswers: [],
    modelAnswer: null,
  };
  switch (content.type) {
    case 'multiple-choice':
      return { ...reveal, correctOptionId: content.data.answer };
    case 'short-answer':
      return content.data.subtype === 'IDENTIFICATION'
        ? {
            ...reveal,
            acceptedAnswers: content.data.answers.map((answer) =>
              answer.aliases.length > 0
                ? `${answer.text} (${answer.aliases.join(', ')})`
                : answer.text,
            ),
          }
        : { ...reveal, modelAnswer: content.data.modelAnswerText };
    case 'description':
      return { ...reveal, modelAnswer: content.data.modelAnswerText };
    case 'critical-thinking':
      return { ...reveal, modelAnswer: content.data.modelAnswerText };
  }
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
 * matching `PracticeItemAnswer` member. Rejects (400) an answer whose `type`/`subtype` doesn't
 * match the item — a Description essay can't be submitted against an MCQ item.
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
          MAX_OPTION_ID_CHARS,
        ),
      };
    case 'short-answer': {
      const entries = raw.answers;
      if (
        !Array.isArray(entries) ||
        entries.length === 0 ||
        entries.length > MAX_SHORT_ANSWER_ENTRIES ||
        entries.some(
          (entry) => typeof entry !== 'string' || entry.length > MAX_SHORT_ANSWER_ENTRY_CHARS,
        )
      ) {
        throw new BadRequestException(
          `answer.answers must be 1-${MAX_SHORT_ANSWER_ENTRIES} strings of at most ${MAX_SHORT_ANSWER_ENTRY_CHARS} characters`,
        );
      }
      if (content.data.subtype === 'WRITTEN' && entries.length !== 1) {
        throw new BadRequestException('answer.answers must hold exactly one entry for this item');
      }
      return { type: 'short-answer', answers: entries as string[] };
    }
    case 'description':
      return { type: 'description', text: boundedString(raw.text, 'text', MAX_TEXT_ANSWER_CHARS) };
    case 'critical-thinking':
      return {
        type: 'critical-thinking',
        text: boundedString(raw.text, 'text', MAX_TEXT_ANSWER_CHARS),
      };
  }
}
