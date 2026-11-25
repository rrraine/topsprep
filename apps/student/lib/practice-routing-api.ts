import {
  PRACTICAL_CODE_LANGUAGES,
  type CodeExecutionResult,
  type CodeTestCase,
  type NextPracticeItemsResult,
  type PracticeItemAnswer,
  type PracticeQuestion,
  type PracticalCodeLanguage,
  type PracticeAnswerResult,
  type PracticeResponseResult,
  type PracticeSessionSummary,
  type RubricCriterionScore,
  type SimulationResumeState,
  type StudentPracticeItem,
} from '@topsprep/types';
import { readApiErrorMessage } from '@topsprep/ui/api-error';
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { PRACTICE_SESSIONS_ENDPOINT } from '../app/constants/study-plan.constant';
import { RUN_CODE_ENDPOINT } from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await authorizedFetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(await readApiErrorMessage(response, (res) => `Request failed: ${res.status}`));
  }
  return (await response.json()) as T;
}

/** Thrown when a practice session can't be loaded; `status` distinguishes "gone" (404) from a
 *  transient failure. */
export class PracticeSessionLoadError extends Error {
  constructor(readonly status: number) {
    super(`Failed to load practice session: ${status}`);
    this.name = 'PracticeSessionLoadError';
  }
}

/** @description `GET /student/practice/sessions/:id` — header + resume state for a session. */
export async function fetchPracticeSession(sessionId: string): Promise<PracticeSessionSummary> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}`,
    { credentials: 'include', headers: { ...authHeader() } },
  );
  if (!response.ok) throw new PracticeSessionLoadError(response.status);
  return (await response.json()) as PracticeSessionSummary;
}

/**
 * @description `GET /student/practice/sessions/:id/resume` — the saved answers of an in-progress
 * Simulation Exam (own answers only; feedback only for check "each").
 */
export async function fetchSimulationResume(sessionId: string): Promise<SimulationResumeState> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/resume`,
    { credentials: 'include', headers: { ...authHeader() } },
  );
  if (!response.ok) throw new Error(`Failed to load the saved answers: ${response.status}`);
  return (await response.json()) as SimulationResumeState;
}

/**
 * @description `POST /student/practice/sessions/:id/next-items` — the next adaptively routed
 * items (answer keys stripped). `servedItemIds` are the items already on screen but unanswered,
 * so the router never hands them back.
 */
export function fetchNextPracticeItems(
  sessionId: string,
  count: number,
  servedItemIds: string[],
): Promise<NextPracticeItemsResult> {
  return postJson(`${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/next-items`, {
    count,
    servedItemIds,
  });
}

/** @description `POST /student/practice/sessions/:id/responses` — server-graded answer. */
export function submitPracticeAnswer(
  sessionId: string,
  itemId: string,
  answer: PracticeItemAnswer,
): Promise<PracticeAnswerResult> {
  return postJson(`${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/responses`, { itemId, answer });
}

/** @description `POST /student/practice/sessions/:id/reveal` — reveal-as-miss. */
export function revealPracticeItem(
  sessionId: string,
  itemId: string,
): Promise<PracticeAnswerResult> {
  return postJson(`${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/reveal`, { itemId });
}

/** @description Scratch run of a coding answer against the item's sample test cases only. */
export function runSampleTests(
  language: string,
  sourceCode: string,
  testCases: CodeTestCase[],
): Promise<CodeExecutionResult> {
  return postJson(RUN_CODE_ENDPOINT, { language, sourceCode, testCases });
}

/**
 * @description Maps a routed item onto the practice templates' question shape, with every answer
 * field left empty — the templates treat an empty key (`correctOptionId`/`modelAnswer`) as "not
 * graded yet" and the host fills it in from `applyGradedResult`. Description and Critical Thinking
 * each keep their own `type` (so the UI can label/color them apart from Short Answer) but still
 * render through the same free-text template (`ShortAnswerPractice`/`PracticeFreeTextQuestion`).
 */
export function toPracticeQuestion(item: StudentPracticeItem): PracticeQuestion {
  const meta = {
    id: item.id,
    topic: item.topicName,
    isNewTopic: false,
    isTeacherReviewed: false,
    reviewer: null,
    context: item.context,
  };
  const content = item.content;

  if (content.type === 'multiple-choice') {
    return {
      ...meta,
      type: 'mcq',
      prompt: item.question,
      options: content.options,
      correctOptionId: '',
      explanation: '',
      wrongOptionReasons: {},
    };
  }
  if (content.type === 'short-answer') {
    return {
      ...meta,
      type: 'short-answer',
      prompt: item.question,
      // Several answers → the template shows one labelled blank (A, B, C…) per answer, so the old
      // "(Give N answers, one per line.)" hint is no longer needed.
      requiredCount: content.requiredCount,
      modelAnswer: '',
      keyPoints: [],
      explanation: '',
    };
  }
  if (content.type === 'description') {
    return {
      ...meta,
      type: 'description',
      prompt: item.question,
      ...(content.subQuestionCount ? { subQuestionCount: content.subQuestionCount } : {}),
      modelAnswer: '',
      keyPoints: [],
      explanation: '',
    };
  }
  if (content.type === 'diagram') {
    return {
      ...meta,
      type: 'diagram',
      prompt: item.question,
      practicalKind: content.practicalKind,
      modelAnswer: '',
      modelDiagramXml: '',
      explanation: '',
    };
  }
  if (content.type === 'code') {
    return {
      ...meta,
      type: 'code',
      prompt: item.question,
      practicalKind: content.practicalKind,
      modelAnswer: '',
      explanation: '',
    };
  }
  return {
    ...meta,
    type: 'critical-thinking',
    prompt: item.question,
    ...(content.subQuestionCount ? { subQuestionCount: content.subQuestionCount } : {}),
    modelAnswer: '',
    keyPoints: [],
    explanation: '',
  };
}

/**
 * @description Builds the answer payload for a free-text template value. Short-answer (always
 * Identification style now) splits entries on new lines, commas, or semicolons; Description and
 * Critical Thinking are each sent whole, tagged with their own matching type — the backend's
 * `parsePracticeItemAnswer` rejects an `answer.type` that doesn't match `content.type`.
 */
export function toFreeTextAnswer(
  item: StudentPracticeItem,
  value: string,
  language: PracticalCodeLanguage = 'python',
): PracticeItemAnswer {
  const content = item.content;
  if (content.type === 'diagram') return { type: 'diagram', xml: value };
  if (content.type === 'code') return { type: 'code', code: value, language };
  if (content.type === 'short-answer') {
    // Several-answer questions keep one answer per line (an answer may itself contain a comma);
    // A single-blank question always sends ONE entry (the server accepts exactly one per blank);
    // an attribute-set key ("Class, name, Grade") is split and matched order-insensitively there.
    const answers = (content.requiredCount > 1 ? value.split(/\n+/) : [value])
      .map((entry) => entry.trim())
      .filter(Boolean);
    return { type: 'short-answer', answers: answers.length > 0 ? answers : [value] };
  }
  if (content.type === 'critical-thinking') {
    return { type: 'critical-thinking', text: value };
  }
  return { type: 'description', text: value };
}

/** "Score: 6.67 / 10", or the ungraded notice — the AI feedback (if any) is separate, see
 *  `gradeFeedbackOf`. */
export function gradeScoreOf(result: PracticeResponseResult): string {
  const { grading } = result;
  if (grading.methods.includes('revealed')) return 'Answer revealed — recorded as a miss.';
  if (grading.status === 'ungraded' || grading.pointsAwarded === null) {
    return "We couldn't grade this answer right now — it won't affect your mastery.";
  }
  return `Score: ${grading.pointsAwarded} / ${grading.maxPoints}`;
}

/** The AI grader's own feedback description, shown under the score — `null` when there is none
 *  (e.g. revealed/ungraded, or a grading method that doesn't produce one). */
export function gradeFeedbackOf(result: PracticeResponseResult): string | null {
  const { grading } = result;
  if (grading.methods.includes('revealed')) return null;
  if (grading.status === 'ungraded' || grading.pointsAwarded === null) return null;
  return grading.feedback ?? null;
}

/** The score and AI feedback the practical (diagram/code) templates show once graded — `pointsAwarded`
 *  is `null` when grading couldn't produce a verdict or the answer was revealed unanswered. */
export function toPracticalResult(result: PracticeResponseResult): {
  pointsAwarded: number | null;
  maxPoints: number;
  feedback: string | null;
} {
  const { grading } = result;
  const noVerdict = grading.status === 'ungraded' || grading.pointsAwarded === null;
  return {
    pointsAwarded: noVerdict ? null : grading.pointsAwarded,
    maxPoints: grading.maxPoints,
    feedback: gradeFeedbackOf(result),
  };
}

/** Narrows a stored language string to a supported one — python when missing or unknown. */
export function toPracticalLanguage(value: string | undefined): PracticalCodeLanguage {
  return (PRACTICAL_CODE_LANGUAGES as readonly string[]).includes(value ?? '')
    ? (value as PracticalCodeLanguage)
    : 'python';
}

/** Multi-part Description/Critical Thinking criterion ids are prefixed `qN-` by `GradingService`
 *  (e.g. `q2-conceptual-accuracy`) — pulls that subquestion's 1-based index back out. */
const SUB_QUESTION_CRITERION_PREFIX = /^q(\d+)-/;

/**
 * @description Collapses Description/Critical Thinking's per-criterion rubric rows into one row
 * per subquestion ("Question Z — N / X") once an item has more than one part, so the Key Point
 * Criteria table shows a single pass/fail-style row per part rather than one row per rubric
 * criterion per part. Every subquestion gets a row — including one that was never AI-graded
 * (too short/blank, scored 0 by `GradingService` without a rubric pass) — defaulted to 0 of its
 * even share of `maxPoints`, rather than silently dropped for having no rubric rows of its own.
 *
 * `ungraded` (the AI rubric call itself failed, not a scored miss — `GradingService`'s
 * `withRubric` fails the *whole* response, never just one part) renders every row as
 * "Question Z — null" instead of a 0/X score, since 0 would read as a verdict on an answer that
 * was never actually graded.
 */
function groupRubricBySubQuestion(
  rubric: readonly RubricCriterionScore[],
  subQuestionCount: number,
  maxPoints: number,
  ungraded: boolean,
): string[] {
  const pointsPerPart = maxPoints / subQuestionCount;
  const totals = new Map<number, { awarded: number; max: number }>(
    Array.from({ length: subQuestionCount }, (_, i) => [i + 1, { awarded: 0, max: 0 }]),
  );
  rubric.forEach((row) => {
    const index = Number(SUB_QUESTION_CRITERION_PREFIX.exec(row.criterionId)?.[1] ?? 1);
    const entry = totals.get(index) ?? { awarded: 0, max: 0 };
    entry.awarded += row.pointsAwarded;
    entry.max += row.maxPoints;
    totals.set(index, entry);
  });
  return [...totals.entries()]
    .sort(([a], [b]) => a - b)
    .map(([index, { awarded, max }]) =>
      ungraded
        ? `Question ${index} — null`
        : `Question ${index} — ${roundToHundredths(awarded)} / ${roundToHundredths(max || pointsPerPart)}`,
    );
}

function roundToHundredths(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * @description The accepted short answers as the student reads them once revealed: a single
 * answer (including a comma-separated attribute set) as-is; several blanks as "A. x" lines in
 * blank order, matching the A/B/C labels beside the inputs.
 */
export function formatAcceptedAnswers(answers: readonly string[]): string {
  if (answers.length <= 1) return answers[0] ?? '';
  return answers.map((answer, index) => `${String.fromCharCode(65 + index)}. ${answer}`).join('\n');
}

/**
 * @description Fills a question's answer fields in from a graded result, so the templates show
 * their normal feedback (MCQ colors + rationale, model answer for the three free-text types). The
 * non-MCQ branch is shared across Short Answer/Description/Critical Thinking — all three only
 * ever fill the same `modelAnswer`/`keyPoints`/`explanation` fields.
 */
export function applyGradedResult(
  question: PracticeQuestion,
  result: PracticeResponseResult,
): PracticeQuestion {
  const { reveal, grading } = result;
  const modelAnswer =
    reveal.modelAnswer ??
    (reveal.acceptedAnswers.length > 0 ? formatAcceptedAnswers(reveal.acceptedAnswers) : '');

  if (question.type === 'mcq') {
    return {
      ...question,
      correctOptionId: reveal.correctOptionId ?? '',
      explanation: result.explanation,
    };
  }
  if (question.type === 'diagram') {
    return {
      ...question,
      modelAnswer: reveal.modelAnswer ?? '',
      modelDiagramXml: reveal.modelDiagramXml ?? '',
      explanation: result.explanation,
    };
  }
  if (question.type === 'code') {
    return { ...question, modelAnswer: reveal.modelAnswer ?? '', explanation: result.explanation };
  }
  const subQuestionCount =
    question.type === 'description' || question.type === 'critical-thinking'
      ? (question.subQuestionCount ?? 1)
      : 1;
  const rubricKeyPoints =
    subQuestionCount > 1
      ? groupRubricBySubQuestion(
          grading.rubric,
          subQuestionCount,
          grading.maxPoints,
          grading.status === 'ungraded',
        )
      : grading.rubric.map(
          (row) => `${row.label}: ${row.pointsAwarded} / ${row.maxPoints} (${row.level})`,
        );
  return {
    ...question,
    // Never left empty once graded — an empty model answer reads as "still grading".
    modelAnswer: modelAnswer || result.explanation || '—',
    keyPoints: [
      ...grading.matchedAnswers.map((answer) => `You covered: ${answer}`),
      ...rubricKeyPoints,
    ],
    explanation: result.explanation,
  };
}
