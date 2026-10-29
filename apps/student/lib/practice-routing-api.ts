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
import { authHeader } from '@topsprep/ui/auth-token';
import { authorizedFetch } from '@topsprep/ui/authorized-fetch';
import { PRACTICE_SESSIONS_ENDPOINT } from '../app/constants/study-plan.constant';
import { PRACTICE_CODE_LANGUAGES, RUN_CODE_ENDPOINT } from '../app/constants/practice.constant';
import { API_BASE_URL } from './env';

async function postJson<T>(path: string, body: unknown): Promise<T> {
  const response = await authorizedFetch(`${API_BASE_URL}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...authHeader() },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const detail = (await response.json().catch(() => null)) as { message?: unknown } | null;
    const message = typeof detail?.message === 'string' ? detail.message : null;
    throw new Error(message ?? `Request failed: ${response.status}`);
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

/** Scenario (if any) above the question — how every template expects a single prompt string. */
function promptOf(item: StudentPracticeItem): string {
  const scenario = 'scenario' in item.content ? item.content.scenario : null;
  return scenario ? `${scenario}\n\n${item.question}` : item.question;
}

/**
 * @description Maps a routed item onto the practice templates' question shape, with every answer
 * field left empty — the templates treat an empty key (`correctOptionId`/`modelAnswer`) as "not
 * graded yet" and the host fills it in from `applyGradedResult`. Description and Case Analysis
 * render in the Short Answer template (free text); UML in Diagramming; Coding in Programming.
 */
export function toPracticeQuestion(item: StudentPracticeItem): PracticeQuestion {
  const meta = {
    id: item.id,
    topic: item.topicName,
    isNewTopic: false,
    isTeacherReviewed: false,
    reviewer: null,
    referenceLessonUrl: item.referenceLessonUrl,
    // MOCK: no content-bank field for this yet — see `PracticeQuestionMeta.exampleCode`'s doc.
    exampleCode: null,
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
  if (content.type === 'performance' && content.subtype === 'CODING') {
    return {
      ...meta,
      type: 'programming',
      prompt: promptOf(item),
      constraints: [],
      languages: [...PRACTICE_CODE_LANGUAGES],
      starterCodeByLanguage: {},
      testCases: content.sampleTestCases,
      rationale: 'Submit your solution to see how it scored.',
    };
  }
  if (content.type === 'performance' && content.subtype === 'UML_DIAGRAM') {
    return {
      ...meta,
      type: 'diagramming',
      prompt: promptOf(item),
      rationale: 'Mark your diagram as done to have it graded.',
      referenceDiagramUrl: null,
    };
  }

  const hint =
    content.type === 'short-answer' &&
    content.subtype === 'IDENTIFICATION' &&
    content.requiredCount > 1
      ? `\n\n(Give ${content.requiredCount} answers, one per line.)`
      : '';
  return {
    ...meta,
    type: 'short-answer',
    prompt: `${promptOf(item)}${hint}`,
    modelAnswer: '',
    keyPoints: [],
  };
}

/**
 * @description Builds the answer payload for a free-text template value. Identification answers
 * split on new lines, commas, or semicolons; every other free-text type is sent whole.
 */
export function toFreeTextAnswer(item: StudentPracticeItem, value: string): PracticeItemAnswer {
  const content = item.content;
  if (content.type === 'short-answer') {
    const answers =
      content.subtype === 'IDENTIFICATION'
        ? value
            .split(/[\n,;]+/)
            .map((entry) => entry.trim())
            .filter(Boolean)
        : [value];
    return { type: 'short-answer', answers: answers.length > 0 ? answers : [value] };
  }
  if (content.type === 'performance' && content.subtype === 'CASE_ANALYSIS') {
    return { type: 'performance', subtype: 'CASE_ANALYSIS', text: value };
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
 * their normal feedback (MCQ colors + rationale, Short Answer model answer, Diagramming/Programming
 * rationale).
 */
export function applyGradedResult(
  question: PracticeQuestion,
  result: PracticeResponseResult,
): PracticeQuestion {
  const { reveal, grading } = result;
  const modelAnswer =
    reveal.modelAnswer ??
    (reveal.acceptedAnswers.length > 0 ? reveal.acceptedAnswers.join('; ') : '');

  switch (question.type) {
    case 'mcq':
      return {
        ...question,
        correctOptionId: reveal.correctOptionId ?? '',
        explanation: result.explanation,
      };
    case 'short-answer':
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
      };
    case 'diagramming':
    case 'programming': {
      const parts = [gradeSummaryOf(result)];
      if (grading.testCases) {
        parts.push(
          `Test cases: ${grading.testCases.passedCount} / ${grading.testCases.totalCount} passed.`,
        );
      }
      parts.push(
        ...grading.rubric.map(
          (row) => `${row.label}: ${row.pointsAwarded} / ${row.maxPoints} (${row.level}).`,
        ),
      );
      if (modelAnswer) parts.push(`Model answer: ${modelAnswer}`);
      // Not `result.explanation` here too — the AI Explanation panel already shows it (authored
      // or AI-generated), so appending it to `rationale` would just duplicate it above that panel.
      return { ...question, rationale: parts.join('\n') };
    }
  }
}
