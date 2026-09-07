import type { PracticeQuestion, PracticeSelfAssessment } from '@topsprep/types';
import { DIAGRAMMING_PLACEHOLDER_QUESTIONS } from './practice-diagramming-api';
import { MCQ_PLACEHOLDER_QUESTIONS } from './practice-mcq-api';
import { PROGRAMMING_PLACEHOLDER_QUESTIONS } from './practice-programming-api';
import { SHORT_ANSWER_PLACEHOLDER_QUESTIONS } from './practice-short-answer-api';

/**
 * A real Zen Mode session mixes item types (per `progress-sync/`'s adaptive routing) — this
 * round-robins the MCQ, Short Answer, Diagramming, and Programming placeholder sets so the
 * combined demo actually exercises the sidebar's multi-color "Item types" legend instead of
 * always showing one color.
 */
const PLACEHOLDER_QUESTION_SETS: PracticeQuestion[][] = [
  MCQ_PLACEHOLDER_QUESTIONS,
  SHORT_ANSWER_PLACEHOLDER_QUESTIONS,
  DIAGRAMMING_PLACEHOLDER_QUESTIONS,
  PROGRAMMING_PLACEHOLDER_QUESTIONS,
];
const longestSetLength = Math.max(...PLACEHOLDER_QUESTION_SETS.map((set) => set.length));
const PLACEHOLDER_QUESTIONS: PracticeQuestion[] = Array.from(
  { length: longestSetLength },
  (_, index) => index,
)
  .flatMap((index) => PLACEHOLDER_QUESTION_SETS.map((set) => set[index]))
  .filter((question): question is PracticeQuestion => question !== undefined);

const PLACEHOLDER_SESSION_META = {
  sessionTitle: 'Network Security Basics',
  modeLabel: 'Zen Mode',
  sessionNumber: 1,
};

export interface PracticeZenSession {
  sessionTitle: string;
  modeLabel: string;
  sessionNumber: number;
  questions: PracticeQuestion[];
  /** Keyed by question id — value is the selected option id (MCQ), free text (Short Answer), or
   *  `'done'` once marked (Diagramming, which has no free-text/option value of its own). Absent
   *  entries are unanswered. */
  answers: Record<string, { value: string; savedAt: string | null }>;
  /** Keyed by question id — draw.io XML once the real embed is wired up; empty for now. Only
   *  Diagramming items use this. */
  diagrams: Record<string, string>;
  /** Keyed by question id — absent entries have no private notes yet. */
  notes: Record<string, { value: string; savedAt: string | null }>;
  flaggedQuestionIds: string[];
  /** Keyed by question id — absent entries have no self-rating yet. */
  selfAssessments: Record<string, PracticeSelfAssessment>;
}

/** In-memory store standing in for a real backend while there's no practice-session endpoint —
 *  resets on page reload. Keyed by session id so multiple tabs/sessions don't collide. */
const sessionStore = new Map<string, PracticeZenSession>();

function getOrSeedSession(sessionId: string): PracticeZenSession {
  const existing = sessionStore.get(sessionId);
  if (existing) return existing;

  const seeded: PracticeZenSession = {
    ...PLACEHOLDER_SESSION_META,
    questions: PLACEHOLDER_QUESTIONS,
    answers: {},
    diagrams: {},
    notes: {},
    flaggedQuestionIds: [],
    selfAssessments: {},
  };
  sessionStore.set(sessionId, seeded);
  return seeded;
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @description Stub for `GET /student/practice/zen-sessions/:sessionId` (not yet implemented —
 * the real endpoint would be driven by `progress-sync/`'s adaptive item-selection/routing).
 * Resolves a deep-cloned copy of the in-memory placeholder session after a short simulated delay,
 * so `useQuery`'s `pending` status is actually visible in the UI.
 */
export async function fetchPracticeZenSession(sessionId: string): Promise<PracticeZenSession> {
  await delay(500);
  return structuredClone(getOrSeedSession(sessionId));
}

/**
 * @description Stub for `PUT /student/practice/zen-sessions/:sessionId/answers/:questionId` —
 * TODO swap for a real `fetch()` once that route exists. Type-agnostic: `value` is an option id
 * for MCQ items or free text for Short Answer items, decided by the caller.
 */
export async function saveAnswer(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(300);
  const session = getOrSeedSession(sessionId);
  session.answers[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/zen-sessions/:sessionId/diagrams/:questionId` —
 *  TODO swap for a real `fetch()` once draw.io's `postMessage` autosave is wired up. Only
 *  Diagramming items call this. */
export async function saveDiagram(
  sessionId: string,
  questionId: string,
  xml: string,
): Promise<void> {
  await delay(300);
  const session = getOrSeedSession(sessionId);
  session.diagrams[questionId] = xml;
}

/** @description Stub for `PUT /student/practice/zen-sessions/:sessionId/notes/:questionId` —
 *  TODO swap for a real `fetch()` once that route exists. */
export async function saveNotes(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const session = getOrSeedSession(sessionId);
  session.notes[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/zen-sessions/:sessionId/flags/:questionId` —
 *  TODO swap for a real `fetch()` call. */
export async function toggleFlag(
  sessionId: string,
  questionId: string,
  flagged: boolean,
): Promise<void> {
  await delay(150);
  const session = getOrSeedSession(sessionId);
  session.flaggedQuestionIds = flagged
    ? [...new Set([...session.flaggedQuestionIds, questionId])]
    : session.flaggedQuestionIds.filter((id) => id !== questionId);
}

/** @description Stub for `PUT /student/practice/zen-sessions/:sessionId/self-assessment/:questionId`
 *  — TODO swap for a real `fetch()` call. A student's own self-rating, never compared across
 *  students (design rule #1) and distinct from the server-computed mastery estimate. */
export async function setSelfAssessment(
  sessionId: string,
  questionId: string,
  value: PracticeSelfAssessment,
): Promise<void> {
  await delay(150);
  const session = getOrSeedSession(sessionId);
  session.selfAssessments[questionId] = value;
}

/**
 * @description Stub for the Execution Service's scratch-run call (`execution/`, Judge0-backed) —
 * TODO wire to the real endpoint once `execution/` is reachable from the Student API. Only
 * Programming items call this.
 */
export async function runCode(
  sessionId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<void> {
  void sessionId;
  void questionId;
  void language;
  void sourceCode;
  await delay(700);
}

/** @description Stub for a coding item's final scored submission (distinct from `runCode`'s
 *  scratch run) — TODO wire to the real endpoint alongside `runCode`. Only Programming items call
 *  this. */
export async function submitCode(
  sessionId: string,
  questionId: string,
  language: string,
  sourceCode: string,
): Promise<void> {
  void language;
  await saveAnswer(sessionId, questionId, sourceCode);
}
