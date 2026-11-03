/**
 * Short Answer authoring shapes — Type A (Identification) and Type B (Short Written Response)
 * are different enough that they share nothing beyond `subtype`. Both live in
 * `PracticeItem.contentData`/`ItemDraft.contentData` (discriminated by `subtype`), same as MCQ's
 * `options`/`answer`.
 */
export type ShortAnswerSubtype = 'IDENTIFICATION' | 'WRITTEN';

/** One acceptable exact answer for an Identification item, plus its true-synonym aliases (0–7,
 *  enforced by the authoring UI, not this type). `id` is positional (1-based). */
export interface ShortAnswerModelAnswer {
  id: number;
  text: string;
  aliases: string[];
}

export interface IdentificationContentData {
  subtype: 'IDENTIFICATION';
  /** How many of `answers` the student must give for full credit — 1 ≤ requiredCount ≤ answers.length. */
  requiredCount: number;
  answers: ShortAnswerModelAnswer[];
}

/**
 * Graded like Description — AI rubric scoring (`SHORT_ANSWER_WRITTEN_RUBRIC`) against
 * `modelAnswerText` (lives in `ModelAnswer.modelText`, same as `DescriptiveContentData`). No
 * leniency pick (the grading service hardcodes 'standard').
 */
export interface WrittenContentData {
  subtype: 'WRITTEN';
  modelAnswerText: string;
}

export type ShortAnswerContentData = IdentificationContentData | WrittenContentData;
