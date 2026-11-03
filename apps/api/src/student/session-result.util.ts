import type { SessionMode } from '@topsprep/db';
import type { SessionDomainDeltaRow, SessionResponseDetail } from '../progress-sync/index.js';
import {
  readGradableContent,
  toAnswerReveal,
  type GradableContent,
} from '../content-bank/index.js';
import type {
  ItemGradingResult,
  PracticeItemAnswer,
  SessionResult,
  SessionResultDomainDelta,
  SessionResultItem,
  SessionResultItemDetail,
  StudentPracticeItem,
} from '@topsprep/types';

const MODE_TITLE: Record<'ZEN' | 'TARGETED', string> = {
  ZEN: 'Zen Session',
  // TODO(design): Standards §6.11 names a targeted session by its subsection instead of a
  // number ("the subsection name for targeted sessions") for the Recent sessions timeline list —
  // not implemented here, since reconstructing a readable name from `PracticeSession.config`
  // after the fact needs another Topic-name lookup this endpoint doesn't otherwise need.
  TARGETED: 'Practice Session',
};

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
      const optionId = record.selectedOptionId;
      const option = content.data.options.find((candidate) => candidate.id === optionId);
      return option?.text ?? 'No answer';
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
  }
}

function readableCorrectAnswer(content: GradableContent): string {
  const reveal = toAnswerReveal(content);
  if (reveal.correctOptionId !== null) {
    const option =
      content.type === 'multiple-choice'
        ? content.data.options.find((candidate) => candidate.id === reveal.correctOptionId)
        : undefined;
    return option?.text ?? reveal.correctOptionId;
  }
  if (reveal.acceptedAnswers.length > 0) return reveal.acceptedAnswers.join(', ');
  return reveal.modelAnswer ?? '';
}

function resultStatus(isCorrect: boolean | null): SessionResultItem['status'] {
  if (isCorrect === true) return 'right';
  if (isCorrect === false) return 'wrong';
  return 'self';
}

/**
 * @description Assembles `SessionResult.items` from the raw response rows
 * `ProgressSyncService.getSessionResponseDetails` returns. Pure (given already-fetched rows) —
 * all the content-bank parsing (answer keys, readable rendering) happens here, once, server-side.
 */
export function buildSessionResultItems(responses: SessionResponseDetail[]): SessionResultItem[] {
  return responses.map((response, index) => {
    const content = readGradableContent(response);
    return {
      index: index + 1,
      questionId: response.questionId,
      type: content.type,
      domain: response.domainCode,
      domainName: response.domainName,
      status: resultStatus(response.isCorrect),
      points: response.pointsAwarded ?? 0,
      maxPoints: response.maxPoints ?? 0,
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
  const content = readGradableContent(response);

  // `gradingDetail` was removed from the schema — full per-criterion detail (rubric breakdowns,
  // etc.) isn't retained for a past response, only the summary fields below.
  const grading: ItemGradingResult = {
    status: response.isCorrect === null ? 'ungraded' : 'graded',
    pointsAwarded: response.pointsAwarded,
    maxPoints: response.maxPoints ?? 0,
    isCorrect: response.isCorrect,
    methods: [],
    rubric: [],
    matchedAnswers: [],
    feedback: null,
  };

  return {
    index,
    item,
    submittedAnswer: (response.responsePayload as PracticeItemAnswer | null) ?? null,
    result: {
      grading,
      reveal: toAnswerReveal(content),
      explanation: response.aiExplanationText,
      mastery: null,
    },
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

export function sessionResultTitle(
  mode: Extract<SessionMode, 'ZEN' | 'STUDY_AREA' | 'TARGETED'>,
  sessionNumber: number,
): string {
  return `${MODE_TITLE[mode]} #${sessionNumber} complete`;
}

export function buildSessionResult(input: {
  id: string;
  mode: Extract<SessionMode, 'ZEN' | 'STUDY_AREA' | 'TARGETED'>;
  sessionNumber: number;
  responses: SessionResponseDetail[];
  domainDeltas: SessionDomainDeltaRow[];
}): SessionResult {
  return {
    id: input.id,
    title: sessionResultTitle(input.mode, input.sessionNumber),
    mode: input.mode,
    items: buildSessionResultItems(input.responses),
    domainDeltas: buildSessionResultDomainDeltas(input.domainDeltas),
  };
}
