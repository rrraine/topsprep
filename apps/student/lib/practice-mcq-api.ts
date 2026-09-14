import type { PracticeMcqQuestion, PracticeSelfAssessment } from '@topsprep/types';

/**
 * Fixed placeholder question set — there's no real item bank or practice-session backend
 * connected yet. Every item is deliberately generic (never real TOPCIT content, per the project's
 * non-negotiable rule). All five are MCQ for now since that's the template this pass builds — the
 * "Item types" legend will show a real mix once Diagramming/Programming land in later passes.
 */
/** Exported so the combined-type Zen demo (`lib/practice-zen-api.ts`) can interleave these with
 *  Short Answer's placeholder set instead of duplicating question content. */
export const MCQ_PLACEHOLDER_QUESTIONS: PracticeMcqQuestion[] = [
  {
    id: 'mcq1',
    type: 'mcq',
    topic: 'Cryptographic Protocols',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt:
      'Which cryptographic protocol provides forward secrecy by generating a unique session key for each connection?',
    options: [
      { id: 'A', text: 'RSA key exchange' },
      { id: 'B', text: 'Diffie-Hellman Ephemeral (DHE)' },
      { id: 'C', text: 'Static Diffie-Hellman' },
      { id: 'D', text: 'ElGamal encryption' },
    ],
    correctOptionId: 'B',
    explanation:
      'Diffie-Hellman Ephemeral (DHE) generates a fresh key pair for each session, so even if a private key is later compromised, past sessions remain secure — Perfect Forward Secrecy (PFS). RSA key exchange uses a static private key, exposing all past sessions if it is ever compromised.',
    wrongOptionReasons: {
      A: 'Does not satisfy the primary requirement of this concept.',
      C: 'Does not satisfy the primary requirement of this concept.',
      D: 'Does not satisfy the primary requirement of this concept.',
    },
    reviewer: { name: 'Prof. Maria Santos', subtitle: 'Faculty, BSCS Dept.', initials: 'PM' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'mcq2',
    type: 'mcq',
    topic: 'M3 Systems & Security',
    isNewTopic: true,
    isTeacherReviewed: true,
    prompt: 'Which HTTP status code indicates a successful request that created a new resource?',
    options: [
      { id: 'A', text: '200 OK' },
      { id: 'B', text: '201 Created' },
      { id: 'C', text: '204 No Content' },
      { id: 'D', text: '302 Found' },
    ],
    correctOptionId: 'B',
    explanation:
      '201 Created specifically signals that the request succeeded and a new resource was created as a result — typically returned from a POST that creates a record, often alongside a Location header pointing to the new resource.',
    wrongOptionReasons: {
      A: '200 OK is a generic success code, not specific to resource creation.',
      C: '204 No Content means success with no response body — used for updates/deletes, not creation.',
      D: '302 Found is a redirect, not a creation response.',
    },
    reviewer: { name: 'Prof. Maria Santos', subtitle: 'Faculty, BSCS Dept.', initials: 'PM' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'mcq3',
    type: 'mcq',
    topic: 'M1 Software Dev',
    isNewTopic: false,
    isTeacherReviewed: false,
    prompt: 'In Big-O notation, what is the time complexity of binary search on a sorted array?',
    options: [
      { id: 'A', text: 'O(1)' },
      { id: 'B', text: 'O(n)' },
      { id: 'C', text: 'O(log n)' },
      { id: 'D', text: 'O(n log n)' },
    ],
    correctOptionId: 'C',
    explanation:
      'Binary search halves the search space on every comparison, so the number of steps needed grows logarithmically with the input size — O(log n).',
    wrongOptionReasons: {
      A: 'O(1) would mean constant time regardless of array size, which only applies to direct index/hash lookups.',
      B: 'O(n) describes a linear scan, not a halving search.',
      D: 'O(n log n) is typical of comparison sorts, not a single search.',
    },
    reviewer: null,
    referenceLessonUrl: null,
  },
  {
    id: 'mcq4',
    type: 'mcq',
    topic: 'M2 Data Mgmt',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt: 'Which SQL clause is used to filter grouped rows after a GROUP BY?',
    options: [
      { id: 'A', text: 'WHERE' },
      { id: 'B', text: 'HAVING' },
      { id: 'C', text: 'ORDER BY' },
      { id: 'D', text: 'LIMIT' },
    ],
    correctOptionId: 'B',
    explanation:
      'HAVING filters groups after aggregation (e.g., COUNT(*) > 5), while WHERE filters individual rows before grouping happens — that distinction is exactly what this question tests.',
    wrongOptionReasons: {
      A: 'WHERE runs before grouping, so it can’t reference aggregate results.',
      C: 'ORDER BY sorts the final result set; it doesn’t filter rows.',
      D: 'LIMIT caps the number of rows returned; it doesn’t filter by condition.',
    },
    reviewer: { name: 'Prof. Maria Santos', subtitle: 'Faculty, BSCS Dept.', initials: 'PM' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'mcq5',
    type: 'mcq',
    topic: 'M4 IT Business',
    isNewTopic: false,
    isTeacherReviewed: false,
    prompt: 'In Agile Scrum, whose responsibility is it to maximize the value of the product?',
    options: [
      { id: 'A', text: 'Scrum Master' },
      { id: 'B', text: 'Development Team' },
      { id: 'C', text: 'Product Owner' },
      { id: 'D', text: 'Project Sponsor' },
    ],
    correctOptionId: 'C',
    explanation:
      'The Product Owner owns the product backlog and is accountable for maximizing the value of the product resulting from the team’s work — prioritizing what gets built and why.',
    wrongOptionReasons: {
      A: 'The Scrum Master facilitates the process and removes impediments, not product value.',
      B: 'The Development Team builds the increment but doesn’t own value prioritization.',
      D: 'A project sponsor isn’t a defined Scrum role at all.',
    },
    reviewer: null,
    referenceLessonUrl: null,
  },
];

const PLACEHOLDER_SESSION_META = {
  sessionTitle: 'Network Security Basics',
  modeLabel: 'Zen Mode',
  sessionNumber: 1,
};

export interface PracticeMcqSession {
  sessionTitle: string;
  modeLabel: string;
  sessionNumber: number;
  questions: PracticeMcqQuestion[];
  /** Keyed by question id — value is the selected option id. Absent entries are unanswered. */
  answers: Record<string, { value: string; savedAt: string | null }>;
  /** Keyed by question id — absent entries have no private notes yet. */
  notes: Record<string, { value: string; savedAt: string | null }>;
  flaggedQuestionIds: string[];
  /** Keyed by question id — absent entries have no self-rating yet. */
  selfAssessments: Record<string, PracticeSelfAssessment>;
}

/** In-memory store standing in for a real backend while there's no practice-session endpoint —
 *  resets on page reload. Keyed by session id so multiple tabs/sessions don't collide. */
const sessionStore = new Map<string, PracticeMcqSession>();

function getOrSeedSession(sessionId: string): PracticeMcqSession {
  const existing = sessionStore.get(sessionId);
  if (existing) return existing;

  const seeded: PracticeMcqSession = {
    ...PLACEHOLDER_SESSION_META,
    questions: MCQ_PLACEHOLDER_QUESTIONS,
    answers: {},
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
 * @description Stub for `GET /student/practice/mcq-sessions/:sessionId` (not yet implemented —
 * the real endpoint would be driven by `progress-sync/`'s adaptive item routing for Zen Mode, or
 * the Study Roadmap's topic scoping for Study Area). Resolves a deep-cloned copy of the in-memory
 * placeholder session after a short simulated delay, so `useQuery`'s `pending` status is actually
 * visible in the UI.
 */
export async function fetchPracticeMcqSession(sessionId: string): Promise<PracticeMcqSession> {
  await delay(500);
  return structuredClone(getOrSeedSession(sessionId));
}

/** @description Stub for `PUT /student/practice/mcq-sessions/:sessionId/answers/:questionId` —
 *  TODO swap for a real `fetch()` once that route exists. */
export async function selectMcqOption(
  sessionId: string,
  questionId: string,
  optionId: string,
): Promise<void> {
  await delay(300);
  const session = getOrSeedSession(sessionId);
  session.answers[questionId] = { value: optionId, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/mcq-sessions/:sessionId/notes/:questionId` —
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

/** @description Stub for `PUT /student/practice/mcq-sessions/:sessionId/flags/:questionId` —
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

/** @description Stub for `PUT /student/practice/mcq-sessions/:sessionId/self-assessment/:questionId`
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
