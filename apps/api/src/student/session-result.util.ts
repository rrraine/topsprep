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
  SessionResult,
  SessionResultDomainDelta,
  SessionResultItem,
  SessionResultItemDetail,
  SessionResultTopicDelta,
  StudentPracticeItem,
} from '@topsprep/types';

const MODE_TITLE: Record<'ZEN' | 'STUDY_AREA' | 'TARGETED', string> = {
  ZEN: 'Zen Session',
  STUDY_AREA: 'Study Session',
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
    case 'performance':
      switch (content.data.subtype) {
        case 'CODING':
          return typeof record.sourceCode === 'string' && record.sourceCode.trim()
            ? `${typeof record.language === 'string' ? record.language : 'Code'} submitted`
            : 'No answer';
        case 'UML_DIAGRAM':
          return typeof record.diagramXml === 'string' && record.diagramXml.trim()
            ? 'Diagram submitted'
            : 'No answer';
        case 'CASE_ANALYSIS': {
          const text = typeof record.text === 'string' ? record.text.trim() : '';
          return text || 'No answer';
        }
      }
  }
}

function readableCorrectAnswer(content: GradableContent, explanation: string): string {
  const reveal = toAnswerReveal(content, explanation);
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
    const content = readGradableContent(response.type, response.contentData);
    return {
      index: index + 1,
      questionId: response.itemId,
      type: content.type,
      domain: response.domainCode,
      domainName: response.domainName,
      status: resultStatus(response),
      points: response.pointsAwarded ?? 0,
      // A skipped question still counts toward the total, at 0 points.
      maxPoints: response.maxPoints ?? maxPointsFor(content),
      yourAnswer: readableAnswer(response.responsePayload, content),
      correctAnswer: readableCorrectAnswer(content, response.explanation),
      why: firstSentence(response.explanation),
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
  const content = readGradableContent(response.type, response.contentData);

  // Older rows predate the `gradingDetail` column — fall back to the summary fields every row
  // has always carried (full detail like rubric breakdowns is simply unavailable for those).
  const grading: ItemGradingResult = (response.gradingDetail as ItemGradingResult | null) ?? {
    status: response.isCorrect === null ? 'ungraded' : 'graded',
    pointsAwarded: response.answered ? response.pointsAwarded : 0,
    maxPoints: response.maxPoints ?? maxPointsFor(content),
    isCorrect: response.isCorrect,
    methods: [],
    rubric: [],
    matchedAnswers: [],
    testCases: null,
    feedback: null,
  };

  return {
    index,
    answered: response.answered,
    item,
    submittedAnswer: (response.responsePayload as PracticeItemAnswer | null) ?? null,
    result: {
      grading,
      reveal: toAnswerReveal(content, response.explanation),
      explanation: response.explanation,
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
  /** TARGETED only — `null` for the other modes. */
  topicDeltas: SessionTopicDeltaRow[] | null;
}): SessionResult {
  return {
    id: input.id,
    title: sessionResultTitle(input.mode, input.sessionNumber),
    mode: input.mode,
    items: buildSessionResultItems(input.responses),
    domainDeltas: buildSessionResultDomainDeltas(input.domainDeltas),
    topicDeltas: input.topicDeltas
      ? buildSessionResultTopicDeltas(input.topicDeltas, input.responses)
      : null,
  };
}
