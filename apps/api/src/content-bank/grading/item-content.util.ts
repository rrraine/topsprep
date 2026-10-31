import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { ItemType } from '@topsprep/db';
import {
  CODING_SAMPLE_TEST_CASE_COUNT,
  DESCRIPTION_MAX_WORDS,
  DESCRIPTION_POINTS,
  DIAGRAMMING_RUBRIC,
  MAX_REFERENCE_DIAGRAM_CHARS,
  MCQ_POINTS,
  SHORT_ANSWER_POINTS,
  WRITTEN_SHORT_ANSWER_MAX_WORDS,
  type CriticalThinkingContentData,
  type DescriptionContentData,
  type ItemAnswerReveal,
  type McqContentData,
  type PerformanceContentData,
  type PracticeItemAnswer,
  type ShortAnswerContentData,
  type StudentItemContent,
} from '@topsprep/types';
import { fromItemRubric, fromStaticRubric } from './rubric-score.util.js';
import { roundPoints } from './text-match.util.js';

// Every cap sits under Express's default 100kb JSON body limit (main.ts sets no override), so an
// over-long answer gets this module's clear 400 rather than an opaque 413 from the body parser.
const MAX_TEXT_ANSWER_CHARS = 10_000;
const MAX_SOURCE_CODE_CHARS = 50_000;
const MAX_SHORT_ANSWER_ENTRIES = 20;
const MAX_SHORT_ANSWER_ENTRY_CHARS = 500;
const MAX_OPTION_ID_CHARS = 4;
const MAX_LANGUAGE_CHARS = 32;

/** An item's `contentData`, narrowed by its `ItemType` — the grader's view (answer keys intact). */
export type GradableContent =
  | { type: 'multiple-choice'; data: McqContentData }
  | { type: 'short-answer'; data: ShortAnswerContentData }
  | { type: 'description'; data: DescriptionContentData }
  | { type: 'critical-thinking'; data: CriticalThinkingContentData }
  | { type: 'performance'; data: PerformanceContentData };

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

/**
 * @description Narrows a stored `contentData` JSON value by its row's `ItemType`. Trusts the
 * detailed shape (`ContentBankService.createItem` validated it on write) but checks the fields a
 * grader dereferences, so a malformed legacy row fails loudly here — as a 500, since it's bad
 * server data, never the student's fault — instead of mis-grading.
 */
export function readGradableContent(type: ItemType, contentData: unknown): GradableContent {
  const malformed = (): never => {
    throw new InternalServerErrorException('Practice item content is malformed');
  };
  if (!isRecord(contentData)) return malformed();

  switch (type) {
    case ItemType.MULTIPLE_CHOICE:
      if (!Array.isArray(contentData.options) || typeof contentData.answer !== 'string') {
        return malformed();
      }
      return { type: 'multiple-choice', data: contentData as unknown as McqContentData };
    case ItemType.SHORT_ANSWER: {
      const valid =
        (contentData.subtype === 'IDENTIFICATION' &&
          typeof contentData.requiredCount === 'number' &&
          Array.isArray(contentData.answers)) ||
        contentData.subtype === 'WRITTEN';
      if (!valid) return malformed();
      return { type: 'short-answer', data: contentData as unknown as ShortAnswerContentData };
    }
    case ItemType.DESCRIPTIVE:
      if (typeof contentData.leniencyLevel !== 'string') return malformed();
      return { type: 'description', data: contentData as unknown as DescriptionContentData };
    case ItemType.CRITICAL_THINKING:
      if (
        typeof contentData.leniencyLevel !== 'string' ||
        typeof contentData.totalScore !== 'number'
      ) {
        return malformed();
      }
      return {
        type: 'critical-thinking',
        data: contentData as unknown as CriticalThinkingContentData,
      };
    case ItemType.PERFORMANCE: {
      const valid =
        (contentData.subtype === 'CODING' &&
          Array.isArray(contentData.testCases) &&
          typeof contentData.totalScore === 'number') ||
        (contentData.subtype === 'UML_DIAGRAM' &&
          isRecord(contentData.referenceDiagram) &&
          typeof contentData.referenceDiagram.content === 'string' &&
          typeof contentData.totalScore === 'number') ||
        (contentData.subtype === 'CASE_ANALYSIS' &&
          isRecord(contentData.rubric) &&
          Array.isArray(contentData.rubric.criteria));
      if (!valid) return malformed();
      return { type: 'performance', data: contentData as unknown as PerformanceContentData };
    }
  }
}

/** Points an item is worth — fixed for MCQ (5) / short-answer (10) / description (30), admin-set
 *  (40–100) for Performance and Critical Thinking. */
export function maxPointsFor(content: GradableContent): number {
  switch (content.type) {
    case 'multiple-choice':
      return MCQ_POINTS;
    case 'short-answer':
      return SHORT_ANSWER_POINTS;
    case 'description':
      return DESCRIPTION_POINTS;
    case 'critical-thinking':
      return content.data.totalScore;
    case 'performance':
      return content.data.subtype === 'CASE_ANALYSIS'
        ? content.data.rubric.maxPoints
        : content.data.totalScore;
  }
}

/**
 * @description The student-safe projection — strips every answer key before an item leaves the
 * server: MCQ `answer`, Identification `answers`, Written concepts/reasons/`referenceAnswer`, all
 * but the sample Coding test cases, and rubric level wording/model answers.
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
      return { type: 'description', maxWords: DESCRIPTION_MAX_WORDS };
    case 'critical-thinking':
      return {
        type: 'critical-thinking',
        maxWords: DESCRIPTION_MAX_WORDS,
        totalScore: content.data.totalScore,
      };
    case 'performance': {
      const data = content.data;
      if (data.subtype === 'CODING') {
        return {
          type: 'performance',
          subtype: 'CODING',
          sampleTestCases: data.testCases.slice(0, CODING_SAMPLE_TEST_CASE_COUNT),
        };
      }
      const criteria =
        data.subtype === 'UML_DIAGRAM'
          ? fromStaticRubric(DIAGRAMMING_RUBRIC, data.totalScore)
          : fromItemRubric(data.rubric);
      return {
        type: 'performance',
        subtype: data.subtype,
        rubric: criteria.map(({ id, label, points }) => ({
          id,
          label,
          points: roundPoints(points),
        })),
      };
    }
  }
}

/** The answer key shown after a Study Area/Zen response. Hidden Coding test cases stay hidden —
 *  revealing them would let the next attempt hardcode outputs. */
export function toAnswerReveal(content: GradableContent, explanation: string): ItemAnswerReveal {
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
        : // Written doubles `explanation` as its model answer, same as Description below.
          { ...reveal, modelAnswer: explanation };
    case 'description':
      // `explanation` doubles as the Description model answer (DescriptionContentData doc comment).
      return { ...reveal, modelAnswer: explanation };
    case 'critical-thinking':
      // Same reasoning as Description — graded the same leniency-band way for now.
      return { ...reveal, modelAnswer: explanation };
    case 'performance':
      switch (content.data.subtype) {
        case 'CODING':
          return reveal;
        case 'UML_DIAGRAM':
          // `explanation` doubles as the UML/Diagram model answer (DiagramContentData doc comment);
          // the reference diagram itself stays server-side.
          return { ...reveal, modelAnswer: explanation };
        case 'CASE_ANALYSIS':
          return { ...reveal, modelAnswer: content.data.modelAnswer };
      }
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
    case 'performance': {
      const subtype = content.data.subtype;
      if (raw.subtype !== subtype) {
        throw new BadRequestException(`answer.subtype must be "${subtype}" for this item`);
      }
      if (subtype === 'CODING') {
        return {
          type: 'performance',
          subtype,
          language: boundedString(raw.language, 'language', MAX_LANGUAGE_CHARS),
          sourceCode: boundedString(raw.sourceCode, 'sourceCode', MAX_SOURCE_CODE_CHARS),
        };
      }
      if (subtype === 'UML_DIAGRAM') {
        return {
          type: 'performance',
          subtype,
          diagramXml: boundedString(raw.diagramXml, 'diagramXml', MAX_REFERENCE_DIAGRAM_CHARS),
        };
      }
      return {
        type: 'performance',
        subtype,
        text: boundedString(raw.text, 'text', MAX_TEXT_ANSWER_CHARS),
      };
    }
  }
}
