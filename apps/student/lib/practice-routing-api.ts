import type {
  CodeExecutionResult,
  CodeTestCase,
  NextPracticeItemsResult,
  PracticeItemAnswer,
  PracticeQuestion,
  PracticeResponseResult,
  PracticeSessionSummary,
  StudentPracticeItem,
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

/** @description `GET /student/practice/sessions/:id` — header + resume state for a session. */
export async function fetchPracticeSession(sessionId: string): Promise<PracticeSessionSummary> {
  const response = await authorizedFetch(
    `${API_BASE_URL}${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}`,
    { credentials: 'include', headers: { ...authHeader() } },
  );
  if (!response.ok) throw new Error(`Failed to load practice session: ${response.status}`);
  return (await response.json()) as PracticeSessionSummary;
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
): Promise<PracticeResponseResult> {
  return postJson(`${PRACTICE_SESSIONS_ENDPOINT}/${sessionId}/responses`, { itemId, answer });
}

/** @description `POST /student/practice/sessions/:id/reveal` — reveal-as-miss. */
export function revealPracticeItem(
  sessionId: string,
  itemId: string,
): Promise<PracticeResponseResult> {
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
export function toFreeTextAnswer(item: StudentPracticeItem, value: string): PracticeItemAnswer {
  const content = item.content;
  if (content.type === 'short-answer') {
    // Several-answer questions keep one answer per line (an answer may itself contain a comma);
    // single-answer ones also accept comma/semicolon-separated entries.
    const answers = value
      .split(content.requiredCount > 1 ? /\n+/ : /[\n,;]+/)
      .map((entry) => entry.trim())
      .filter(Boolean);
    return { type: 'short-answer', answers: answers.length > 0 ? answers : [value] };
  }
  if (content.type === 'critical-thinking') {
    return { type: 'critical-thinking', text: value };
  }
  return { type: 'description', text: value };
}

/** "Score: 6.67 / 10" (plus the AI feedback, if any), or the ungraded notice. */
export function gradeSummaryOf(result: PracticeResponseResult): string {
  const { grading } = result;
  if (grading.methods.includes('revealed')) return 'Answer revealed — recorded as a miss.';
  if (grading.status === 'ungraded' || grading.pointsAwarded === null) {
    return "We couldn't grade this answer right now — it won't affect your mastery.";
  }
  const score = `Score: ${grading.pointsAwarded} / ${grading.maxPoints}`;
  return grading.feedback ? `${score} — ${grading.feedback}` : score;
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
    (reveal.acceptedAnswers.length > 0 ? reveal.acceptedAnswers.join('; ') : '');

  if (question.type === 'mcq') {
    return {
      ...question,
      correctOptionId: reveal.correctOptionId ?? '',
      explanation: result.explanation,
    };
  }
  return {
    ...question,
    // Never left empty once graded — an empty model answer reads as "still grading".
    modelAnswer: modelAnswer || result.explanation || '—',
    keyPoints: [
      ...grading.matchedAnswers.map((answer) => `You covered: ${answer}`),
      ...grading.rubric.map(
        (row) => `${row.label}: ${row.pointsAwarded} / ${row.maxPoints} (${row.level})`,
      ),
    ],
    explanation: result.explanation,
  };
}
