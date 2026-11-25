import type { SessionMode } from '@topsprep/db';
import type {
  SessionDomainDeltaRow,
  SessionResponseDetail,
  SessionTopicDeltaRow,
} from '../progress-sync/index.js';
import {
  maxPointsFor,
  readGradableContent,
  toAnswerReveal,
  type GradableContent,
} from '../content-bank/index.js';
import type {
  ItemGradingResult,
  PracticeItemAnswer,
  PracticeResponseResult,
  SessionResult,
  SessionResultDomainDelta,
  SessionResultItem,
  SessionResultItemDetail,
  SessionResultTopicDelta,
  StudentPracticeItem,
} from '@topsprep/types';

/** The session modes the Results/review screens can show. A Mock Exam is only reviewable once
 *  submitted (checked in `StudentService`, not here). */
export type ReviewableSessionMode = Extract<SessionMode, 'ZEN' | 'TARGETED' | 'MOCK_EXAM'>;

const MODE_TITLE: Record<ReviewableSessionMode, string> = {
  ZEN: 'Zen Session',
  TARGETED: 'Practice Session',
  MOCK_EXAM: 'Mock Exam',
};

/** A TOPCIT Simulation Exam run is a TARGETED session carrying `config.simulationExamId`. */
export const SIMULATION_TITLE = 'TOPCIT Simulation Exam';

/** First sentence of `text` (its first `.`/`!`/`?` plus whatever follows the final match's
 *  boundary), trimmed — the Questions card's "Why" line. Falls back to the whole string if it
 *  has no sentence-ending punctuation. */
function firstSentence(text: string): string {
  const match = /^.*?[.!?]/.exec(text.trim());
  return (match ? match[0] : text).trim();
}

function readableAnswer(payload: unknown, content: GradableContent): string {
  if (!payload || typeof payload !== 'object') return 'No answer';
  const record = payload as Record<string, unknown>;

  switch (content.type) {
    case 'multiple-choice': {
      // An option is its own text now — the stored `selectedOptionId` already *is* the readable
      // answer, no lookup needed.
      const selected = record.selectedOptionId;
      return typeof selected === 'string' && selected ? selected : 'No answer';
    }
    case 'short-answer': {
      const answers = Array.isArray(record.answers)
        ? record.answers.filter(
            (value): value is string => typeof value === 'string' && value.trim() !== '',
          )
        : [];
      return answers.length > 0 ? answers.join(', ') : 'No answer';
    }
    case 'description':
    case 'critical-thinking': {
      const text = typeof record.text === 'string' ? record.text.trim() : '';
      return text || 'No answer';
    }
    case 'diagram':
      return typeof record.xml === 'string' && record.xml.trim()
        ? 'Diagram submitted'
        : 'No answer';
    case 'code': {
      const code = typeof record.code === 'string' ? record.code.trim() : '';
      return code || 'No answer';
    }
  }
}

function readableCorrectAnswer(content: GradableContent): string {
  const reveal = toAnswerReveal(content);
  // An option is its own text now — `correctOptionId` already *is* the readable answer.
  if (reveal.correctOptionId !== null) return reveal.correctOptionId;
  if (reveal.acceptedAnswers.length > 0) return reveal.acceptedAnswers.join(', ');
  return reveal.modelAnswer ?? '';
}

function resultStatus(response: SessionResponseDetail): SessionResultItem['status'] {
  if (!response.answered) return 'unanswered';
  const { isCorrect } = response;
  if (isCorrect === true) return 'right';
  if (isCorrect === false) return 'wrong';
  return 'self';
}

/**
 * @description Assembles `SessionResult.items` from the raw rows
 * `ProgressSyncService.getSessionResponseDetails` returns — skipped questions included. Pure (given already-fetched rows) —
 * all the content-bank parsing (answer keys, readable rendering) happens here, once, server-side.
 */
export function buildSessionResultItems(responses: SessionResponseDetail[]): SessionResultItem[] {
  return responses.map((response, index) => {
    const content = readGradableContent(response);
    return {
      index: index + 1,
      questionId: response.questionId,
      ...(response.displayNumber !== undefined
        ? { displayNumber: response.displayNumber, partNumber: response.partNumber ?? null }
        : {}),
      type: content.type,
      domain: response.domainCode,
      domainName: response.domainName,
      status: resultStatus(response),
      points: response.pointsAwarded ?? 0,
      // A question the student viewed but skipped still counts toward the total, at 0 points —
      // `responses` is already scoped to viewed/answered items only (`ProgressSyncService
      // .completeSession` trims `servedItemIds` down to those before Results ever reads it).
      maxPoints: response.maxPoints ?? maxPointsFor(content),
      yourAnswer: readableAnswer(response.responsePayload, content),
      correctAnswer: readableCorrectAnswer(content),
      why: firstSentence(response.aiExplanationText),
      questionText: response.question,
    };
  });
}

/**
 * @description Builds the read-only question view's detail payload (Standards §6.18) for one
 * response — reusing `response`'s already-fetched row (same one `buildSessionResultItems` maps
 * into the flattened `SessionResultItem`) plus the item's full student-facing shape. Returns
 * `item`/`result` in exactly the shape a *live* session already produces
 * (`StudentPracticeItem`/`PracticeResponseResult`), so the client re-reveals this question with
 * `toPracticeQuestion` + `applyGradedResult` — the same functions the live templates use — rather
 * than a second, parallel mapping living only on the backend.
 */
export function buildSessionResultItemDetail(
  index: number,
  response: SessionResponseDetail,
  item: StudentPracticeItem,
): SessionResultItemDetail {
  return {
    index,
    answered: response.answered,
    item,
    submittedAnswer: (response.responsePayload as PracticeItemAnswer | null) ?? null,
    result: buildSessionResultFeedback(response),
  };
}

/**
 * @description The feedback of one stored response (grading summary, answer key, explanation) in
 * the same `PracticeResponseResult` shape a live answer returns. Shared by the results review and
 * the Simulation Exam resume (check "each" only — a withheld attempt never calls this).
 */
export function buildSessionResultFeedback(
  response: SessionResponseDetail,
): PracticeResponseResult {
  const content = readGradableContent(response);

  // `gradingDetail` was removed from the schema — full per-criterion detail (rubric breakdowns,
  // etc.) isn't retained for a past response, only the summary fields below.
  const grading: ItemGradingResult = {
    status: response.isCorrect === null ? 'ungraded' : 'graded',
    pointsAwarded: response.answered ? response.pointsAwarded : 0,
    maxPoints: response.maxPoints ?? maxPointsFor(content),
    isCorrect: response.isCorrect,
    methods: [],
    rubric: [],
    matchedAnswers: [],
    matchedByIndex: [],
    feedback: null,
  };

  return {
    grading,
    reveal: toAnswerReveal(content),
    explanation: response.aiExplanationText,
    mastery: null,
  };
}

/** Rounds each delta row's `from`/`to` to a whole percent — the raw rows carry float precision
 *  from the 0–1 BKT estimate. */
export function buildSessionResultDomainDeltas(
  rows: SessionDomainDeltaRow[],
): SessionResultDomainDelta[] {
  return rows.map((row) => ({
    code: row.code,
    name: row.name,
    from: Math.round(row.from),
    to: Math.round(row.to),
    inSession: row.inSession,
  }));
}

/** One row per chosen topic: its rounded mastery change plus how many of the topic's given
 *  questions were answered and answered correctly. */
export function buildSessionResultTopicDeltas(
  rows: SessionTopicDeltaRow[],
  responses: SessionResponseDetail[],
): SessionResultTopicDelta[] {
  return rows.map((row) => {
    const given = responses.filter((response) => response.topicId === row.topicId);
    const answered = given.filter((response) => response.answered);
    return {
      topicId: row.topicId,
      name: row.name,
      from: Math.round(row.from),
      to: Math.round(row.to),
      inSession: row.inSession,
      correct: answered.filter((response) => response.isCorrect === true).length,
      answered: answered.length,
      total: given.length,
    };
  });
}

/**
 * @description The Recent sessions list label for a Targeted session (Standards §6.11 names it by
 * what was practiced, not a number): the Topic's name, or `Name +N more` when several Topics were
 * picked. Falls back to `Targeted practice` when no Topic name could be resolved.
 */
export function targetedSessionLabel(topicNames: string[]): string {
  const [first, ...rest] = topicNames;
  if (!first) return 'Targeted practice';
  return rest.length > 0 ? `${first} +${rest.length} more` : first;
}

/**
 * @description The Results/review header, e.g. "Zen Session #3 complete". A Practical Playground
 * run is a TARGETED session flagged `practicalOnly`, so it is named "Practical Playground" rather
 * than "Practice Session" (matching its Recent sessions label).
 */
export function sessionResultTitle(
  mode: ReviewableSessionMode,
  sessionNumber: number,
  practicalOnly = false,
  simulation = false,
): string {
  const name =
    mode === 'TARGETED' && simulation
      ? SIMULATION_TITLE
      : mode === 'TARGETED' && practicalOnly
        ? 'Practical Playground'
        : MODE_TITLE[mode];
  return `${name} #${sessionNumber} ${mode === 'MOCK_EXAM' ? 'review' : 'complete'}`;
}

export function buildSessionResult(input: {
  id: string;
  mode: ReviewableSessionMode;
  sessionNumber: number;
  /** TARGETED only — the session was a Practical Playground run. */
  practicalOnly?: boolean;
  /** TARGETED only — the session was a TOPCIT Simulation Exam run. */
  simulation?: boolean;
  /** Simulation only — sum of the paper's per-question points. */
  paperTotalPoints?: number;
  responses: SessionResponseDetail[];
  domainDeltas: SessionDomainDeltaRow[];
  /** TARGETED only — `null` for the other modes. */
  topicDeltas: SessionTopicDeltaRow[] | null;
}): SessionResult {
  return {
    id: input.id,
    title: sessionResultTitle(
      input.mode,
      input.sessionNumber,
      input.practicalOnly,
      input.simulation,
    ),
    mode: input.mode,
    ...(input.paperTotalPoints !== undefined ? { paperTotalPoints: input.paperTotalPoints } : {}),
    items: buildSessionResultItems(input.responses),
    domainDeltas: buildSessionResultDomainDeltas(input.domainDeltas),
    topicDeltas: input.topicDeltas
      ? buildSessionResultTopicDeltas(input.topicDeltas, input.responses)
      : null,
  };
}
