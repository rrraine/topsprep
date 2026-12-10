import {
  CODE_BLANK_MIN_ANSWERS,
  CRITICAL_THINKING_SCORE_TIERS,
  classifyDrawnStatement,
  PRACTICAL_KINDS,
  isDiagramKind,
  type PracticalKindValue,
} from '@topsprep/types';

/** One validated entry of a practical-question import file. */
export interface PracticalQuestionInput {
  question: string;
  practicalKind: PracticalKindValue;
  /** Required for a diagram kind (draw.io XML). */
  modelDiagramXml?: string;
  /** A `CODE` item has exactly one of `modelCode` (a full model program) or `blankAnswers`. */
  modelCode?: string;
  /** Fill-in-the-blank `CODE` item: one accepted answer per blank (A, B, C…), in order, two or
   *  more. Stored as the `ModelAnswer.modelText` entries. */
  blankAnswers?: string[];
  /** Exactly one of `topicId` / `topicCode` is set. Ids differ per database; codes do not. */
  topicId?: string;
  /** Stable `Topic.code` (e.g. `1.1.1.2`), resolved to a topic id in the target database. */
  topicCode?: string;
  criticalThinkingScore: 40 | 60 | 80 | 100;
  /** Optional text context; the question must then mention `[Context]`. */
  context?: string;
  /** Optional explanation shown to the student after answering (`aiExplanationText`). */
  explanation?: string;
}

const CONTEXT_REFERENCE = '[Context]';

/** Questions that look like practical (diagram/code) tasks. */
const PRACTICAL_PATTERN =
  /\b(UML|use case|class diagram|sequence diagram|activity diagram|state (machine|diagram)|ERD|flowchart|pseudocode|write a (program|function|query)|implement|algorithm)\b/i;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function nonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

/**
 * @description Validates a parsed practical-question import file. Throws an Error naming the
 * 1-based entry (e.g. "entry 2") and the bad field on the first problem found.
 */
export function parsePracticalQuestionFile(json: unknown): PracticalQuestionInput[] {
  if (!Array.isArray(json)) throw new Error('The import file must be a JSON array of questions');
  if (json.length === 0) throw new Error('The import file must contain at least one question');

  return json.map((raw: unknown, index): PracticalQuestionInput => {
    const label = `entry ${index + 1}`;
    if (!isRecord(raw)) throw new Error(`${label}: must be an object`);

    if (!nonEmptyString(raw.question)) throw new Error(`${label}: question is required`);
    const hasId = raw.topicId !== undefined;
    const hasCode = raw.topicCode !== undefined;
    if (hasId === hasCode) {
      throw new Error(`${label}: give exactly one of topicId or topicCode`);
    }
    if (hasId && !nonEmptyString(raw.topicId))
      throw new Error(`${label}: topicId must be non-empty text`);
    if (hasCode && !nonEmptyString(raw.topicCode)) {
      throw new Error(`${label}: topicCode must be non-empty text`);
    }
    const kind = raw.practicalKind;
    if (typeof kind !== 'string' || !(PRACTICAL_KINDS as readonly string[]).includes(kind)) {
      throw new Error(`${label}: practicalKind must be one of ${PRACTICAL_KINDS.join(', ')}`);
    }
    const practicalKind = kind as PracticalKindValue;
    const score = raw.criticalThinkingScore;
    if (!(CRITICAL_THINKING_SCORE_TIERS as readonly unknown[]).includes(score)) {
      throw new Error(
        `${label}: criticalThinkingScore must be one of ${CRITICAL_THINKING_SCORE_TIERS.join(', ')}`,
      );
    }

    const entry: PracticalQuestionInput = {
      question: raw.question,
      practicalKind,
      criticalThinkingScore: score as PracticalQuestionInput['criticalThinkingScore'],
    };
    if (hasId) entry.topicId = raw.topicId as string;
    else entry.topicCode = raw.topicCode as string;

    if (isDiagramKind(practicalKind)) {
      if (!nonEmptyString(raw.modelDiagramXml)) {
        throw new Error(`${label}: modelDiagramXml is required for a ${practicalKind} item`);
      }
      entry.modelDiagramXml = raw.modelDiagramXml;
    } else if (raw.blankAnswers !== undefined) {
      if (raw.modelCode !== undefined) {
        throw new Error(`${label}: give exactly one of modelCode or blankAnswers`);
      }
      const blanks = raw.blankAnswers;
      if (
        !Array.isArray(blanks) ||
        blanks.length < CODE_BLANK_MIN_ANSWERS ||
        !blanks.every(nonEmptyString)
      ) {
        throw new Error(
          `${label}: blankAnswers must list at least ${CODE_BLANK_MIN_ANSWERS} non-empty answers`,
        );
      }
      entry.blankAnswers = blanks;
    } else {
      if (!nonEmptyString(raw.modelCode)) {
        throw new Error(`${label}: modelCode is required for a CODE item`);
      }
      entry.modelCode = raw.modelCode;
    }

    if (raw.context !== undefined) {
      if (!nonEmptyString(raw.context)) throw new Error(`${label}: context must be non-empty text`);
      entry.context = raw.context;
    }
    if (raw.explanation !== undefined) {
      if (!nonEmptyString(raw.explanation)) {
        throw new Error(`${label}: explanation must be non-empty text`);
      }
      entry.explanation = raw.explanation;
    }
    if (Boolean(entry.context) !== entry.question.includes(CONTEXT_REFERENCE)) {
      throw new Error(
        `${label}: question must mention "${CONTEXT_REFERENCE}" exactly when a context is given`,
      );
    }
    return entry;
  });
}

/** Ids of the questions whose text looks like a practical (diagram/code) task. */
export function findPracticalCandidates(questions: { id: string; text: string }[]): string[] {
  return questions.filter((q) => PRACTICAL_PATTERN.test(q.text)).map((q) => q.id);
}

/** One sub-question that asks the student to draw a diagram but is not marked as a drawn part. */
export interface DrawnSubQuestionCandidate {
  /** The question's id. */
  id: string;
  /** 1-based sub-question number. */
  part: number;
  /** The diagram kind the wording points to; `null` for a `mixed` part. */
  kind: PracticalKindValue | null;
  /** It asks for a drawing AND words (e.g. "draw … and discuss …"): split it into two
   *  sub-questions — one drawn, one written — rather than marking it. */
  mixed: boolean;
  /** The sub-question's own statement, whitespace collapsed. */
  statement: string;
}

const SUBQUESTIONS_MARKER = '///SUBQUESTIONS';
const SUB_PART_HEADER = /\/\/\/\((\d+)(:[A-Z_]+)?\)/g;

/**
 * @description Finds sub-questions that ask the student to draw a diagram but are still unmarked
 * written parts (`///(n)` rather than `///(n:KIND)`). Looks only inside a question's
 * `///SUBQUESTIONS` block; an already-marked part is skipped. Read-only helper for
 * `list-drawn-subquestion-candidates.ts`.
 */
export function findDrawnSubQuestionCandidates(
  questions: { id: string; text: string }[],
): DrawnSubQuestionCandidate[] {
  const found: DrawnSubQuestionCandidate[] = [];
  for (const question of questions) {
    const markerAt = question.text.indexOf(SUBQUESTIONS_MARKER);
    if (markerAt === -1) continue;
    const block = question.text.slice(markerAt + SUBQUESTIONS_MARKER.length);
    const headers = [...block.matchAll(SUB_PART_HEADER)];
    headers.forEach((header, position) => {
      if (header[2]) return; // already marked as a drawn part
      const start = header.index! + header[0].length;
      const end = headers[position + 1]?.index ?? block.length;
      const statement = block.slice(start, end).replace(/\s+/g, ' ').trim();
      const verdict = classifyDrawnStatement(statement);
      if (!verdict.kind && !verdict.mixed) return;
      found.push({
        id: question.id,
        part: Number(header[1]),
        kind: verdict.kind,
        mixed: verdict.mixed,
        statement,
      });
    });
  }
  return found;
}
