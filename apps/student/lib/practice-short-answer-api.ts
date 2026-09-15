import type { PracticeSelfAssessment, PracticeShortAnswerQuestion } from '@topsprep/types';

/**
 * Fixed placeholder question set — there's no real item bank or practice-session backend
 * connected yet. Every item is deliberately generic (never real TOPCIT content, per the project's
 * non-negotiable rule). All five are Short Answer for now since that's the only Practice/Zen
 * template built so far — the "Item types" legend will show a real mix once the MCQ/Diagramming/
 * Programming templates land in later passes.
 */
/** Exported so the combined-type Zen demo (`lib/practice-zen-api.ts`) can interleave these with
 *  MCQ's placeholder set instead of duplicating question content. */
export const SHORT_ANSWER_PLACEHOLDER_QUESTIONS: PracticeShortAnswerQuestion[] = [
  {
    id: 'sa1',
    type: 'short-answer',
    topic: 'M3 Systems & Security',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt: 'What is the principle of least privilege, and why does it reduce security risk?',
    modelAnswer:
      'The principle of least privilege means granting a user or process only the access rights strictly necessary to perform its task, nothing more. It reduces risk because a compromised account or process can only do as much damage as the permissions it was given — limiting the blast radius of a breach and reducing the attack surface overall.',
    keyPoints: [
      'Minimum necessary access, not maximum convenience',
      'Limits blast radius if an account/process is compromised',
      'Applies to users, services, and processes alike',
    ],
    reviewer: { name: 'Prof. Carlos Reyes', subtitle: 'Faculty, Network Security', initials: 'PC' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'sa2',
    type: 'short-answer',
    topic: 'M3 Systems & Security',
    isNewTopic: true,
    isTeacherReviewed: true,
    prompt:
      'Briefly explain the difference between symmetric and asymmetric encryption, and give one practical use case for each.',
    modelAnswer:
      'Symmetric encryption uses a single shared key for both encryption and decryption (e.g., AES). It is fast, making it ideal for bulk data encryption like encrypting files or databases. Asymmetric encryption uses a key pair — a public key to encrypt and a private key to decrypt (e.g., RSA). It is slower but solves the key-distribution problem, making it ideal for secure key exchange and digital signatures, such as TLS handshakes.',
    keyPoints: [
      'Symmetric = one shared key; fast; example algorithm (AES, DES)',
      'Asymmetric = public/private key pair; solves key distribution',
      'One concrete use case for each (e.g., file encryption vs. TLS handshake)',
    ],
    reviewer: { name: 'Prof. Carlos Reyes', subtitle: 'Faculty, Network Security', initials: 'PC' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'sa3',
    type: 'short-answer',
    topic: 'M3 Systems & Security',
    isNewTopic: false,
    isTeacherReviewed: false,
    prompt: 'What is a man-in-the-middle attack, and name one common defense against it.',
    modelAnswer:
      'A man-in-the-middle (MITM) attack is when an attacker secretly intercepts and possibly alters communication between two parties who believe they are communicating directly with each other. A common defense is using TLS/HTTPS with certificate validation, which authenticates the server and encrypts the channel so an intercepted message can’t be read or silently modified.',
    keyPoints: [
      'Attacker intercepts communication between two parties',
      'Both parties believe they’re talking directly to each other',
      'Defense: TLS/HTTPS with certificate validation (or similar)',
    ],
    reviewer: null,
    referenceLessonUrl: null,
  },
  {
    id: 'sa4',
    type: 'short-answer',
    topic: 'M1 Software Dev',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt:
      'What problem does database normalization solve, and what is one tradeoff it introduces?',
    modelAnswer:
      'Normalization organizes a relational schema to reduce data redundancy and prevent update/insert/delete anomalies, by splitting data into related tables. The tradeoff is query performance: retrieving data that’s now spread across multiple tables often requires joins, which can be slower than reading from a single denormalized table.',
    keyPoints: [
      'Reduces redundancy, prevents update/insert/delete anomalies',
      'Splits data across related tables via keys',
      'Tradeoff: more joins needed, can cost query performance',
    ],
    reviewer: { name: 'Prof. Carlos Reyes', subtitle: 'Faculty, Network Security', initials: 'PC' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
  },
  {
    id: 'sa5',
    type: 'short-answer',
    topic: 'M4 IT Business',
    isNewTopic: false,
    isTeacherReviewed: false,
    prompt:
      'Describe one advantage and one tradeoff of using a microservices architecture over a monolith.',
    modelAnswer:
      'One advantage is independent deployability — each service can be built, scaled, and deployed on its own, so teams can move faster without waiting on the whole system. A tradeoff is operational complexity: distributed systems introduce network latency, partial failure modes, and the need for service discovery/monitoring that a single monolithic deployment doesn’t have to deal with.',
    keyPoints: [
      'Advantage: independent deployability/scaling per service',
      'Tradeoff: added operational/distributed-systems complexity',
      'One concrete example of either side strengthens the answer',
    ],
    reviewer: null,
    referenceLessonUrl: null,
  },
];

export interface PracticeShortAnswerSession {
  sessionTitle: string;
  modeLabel: string;
  sessionNumber: number;
  questions: PracticeShortAnswerQuestion[];
  /** Keyed by question id — absent entries are unanswered. */
  answers: Record<string, { value: string; savedAt: string | null }>;
  /** Keyed by question id — absent entries have no private notes yet. */
  notes: Record<string, { value: string; savedAt: string | null }>;
  flaggedQuestionIds: string[];
  /** Keyed by question id — absent entries have no self-rating yet. */
  selfAssessments: Record<string, PracticeSelfAssessment>;
}

const PLACEHOLDER_SESSION_META = {
  sessionTitle: 'Network Security Basics',
  modeLabel: 'Zen Mode',
  sessionNumber: 1,
};

/** In-memory store standing in for a real backend while there's no practice-session endpoint —
 *  resets on page reload. Keyed by session id so multiple tabs/sessions don't collide. */
const sessionStore = new Map<string, PracticeShortAnswerSession>();

function getOrSeedSession(sessionId: string): PracticeShortAnswerSession {
  const existing = sessionStore.get(sessionId);
  if (existing) return existing;

  const seeded: PracticeShortAnswerSession = {
    ...PLACEHOLDER_SESSION_META,
    questions: SHORT_ANSWER_PLACEHOLDER_QUESTIONS,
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
 * @description Stub for `GET /student/practice/sessions/:sessionId` (not yet implemented on the
 * backend — the real endpoint would be driven by `progress-sync/`'s adaptive item routing for Zen
 * Mode, or by the Study Roadmap's topic scoping for Study Area). Resolves a deep-cloned copy of
 * the in-memory placeholder session after a short simulated delay, so `useQuery`'s `pending`
 * status is actually visible in the UI.
 */
export async function fetchPracticeShortAnswerSession(
  sessionId: string,
): Promise<PracticeShortAnswerSession> {
  await delay(500);
  return structuredClone(getOrSeedSession(sessionId));
}

/** @description Stub for `PUT /student/practice/sessions/:sessionId/answers/:questionId` — TODO
 *  swap for a real `fetch()` once that route exists. */
export async function saveShortAnswer(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const session = getOrSeedSession(sessionId);
  session.answers[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/sessions/:sessionId/notes/:questionId` — TODO
 *  swap for a real `fetch()` once that route exists. */
export async function saveNotes(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const session = getOrSeedSession(sessionId);
  session.notes[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/sessions/:sessionId/flags/:questionId` — TODO
 *  swap for a real `fetch()` call. */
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

/** @description Stub for `PUT /student/practice/sessions/:sessionId/self-assessment/:questionId`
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
