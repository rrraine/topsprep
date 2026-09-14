import type { PracticeDiagrammingQuestion, PracticeSelfAssessment } from '@topsprep/types';

/**
 * Fixed placeholder question set — there's no real item bank or practice-session backend
 * connected yet. Every item is deliberately generic (never real TOPCIT content, per the project's
 * non-negotiable rule).
 */
export const DIAGRAMMING_PLACEHOLDER_QUESTIONS: PracticeDiagrammingQuestion[] = [
  {
    id: 'dg1',
    type: 'diagramming',
    topic: 'System Architecture',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt:
      'Draw a flowchart for a login authentication process. Include: Start → User enters credentials → Validate credentials → Decision (valid?) → Yes path: Grant Access → End; No path: Show Error → loop back to credential entry. Use proper flowchart symbols (oval for Start/End, rectangle for processes, diamond for decisions).',
    rationale:
      "A well-structured authentication flowchart should use an oval for Start/End terminals, rectangles for processing steps (validating credentials, granting access, showing error), and a diamond for the branching decision. The 'No' branch must loop back, not terminate — infinite login without lockout is a real UX and security pattern to note.",
    reviewer: { name: 'Prof. Ana Lim', subtitle: 'Faculty, IT Infrastructure', initials: 'PA' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
    referenceDiagramUrl: null,
  },
  {
    id: 'dg2',
    type: 'diagramming',
    topic: 'M2 Data Mgmt',
    isNewTopic: true,
    isTeacherReviewed: true,
    prompt:
      'Draw an entity-relationship diagram for a simple library system with three entities: Book, Member, and Loan. A Member can have many Loans; each Loan references exactly one Book and one Member.',
    rationale:
      'A correct ERD shows Book and Member as independent entities, with Loan as an associative entity carrying foreign keys to both (a many-to-many relationship between Book and Member, resolved through Loan). Cardinality notation on each connecting line should reflect "one Member to many Loans" and "one Book to many Loans."',
    reviewer: { name: 'Prof. Ana Lim', subtitle: 'Faculty, IT Infrastructure', initials: 'PA' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
    referenceDiagramUrl: null,
  },
  {
    id: 'dg3',
    type: 'diagramming',
    topic: 'M3 Systems & Security',
    isNewTopic: false,
    isTeacherReviewed: false,
    prompt:
      'Draw a sequence diagram showing the request flow between a Client, an API Gateway, and an Auth Service for a login request, including the success response back to the Client.',
    rationale:
      'A sequence diagram for this flow should show the Client sending a request to the API Gateway, the Gateway forwarding credentials to the Auth Service, the Auth Service validating and returning a token, and the Gateway relaying the response back to the Client — arrows ordered top-to-bottom by time, with a lifeline per participant.',
    reviewer: null,
    referenceLessonUrl: null,
    referenceDiagramUrl: null,
  },
  {
    id: 'dg4',
    type: 'diagramming',
    topic: 'M1 Software Dev',
    isNewTopic: false,
    isTeacherReviewed: true,
    prompt:
      'Draw a state diagram for an order in an e-commerce system, with states: Placed, Paid, Shipped, Delivered, and Cancelled. Show valid transitions between them, including where cancellation is still possible.',
    rationale:
      'A correct state diagram shows a linear happy path (Placed → Paid → Shipped → Delivered) with Cancelled reachable from Placed and Paid, but not from Shipped or Delivered — once an order ships, cancellation is no longer a valid transition in most real systems, which is the key modeling decision this item is testing.',
    reviewer: { name: 'Prof. Ana Lim', subtitle: 'Faculty, IT Infrastructure', initials: 'PA' },
    // No real per-topic lesson page exists yet, and the placeholder TOPCIT homepage link this
    // previously pointed at doesn't reliably resolve — omit rather than link out to a dead URL
    // (referenceLessonUrl is optional for exactly this "none exists yet" case).
    referenceLessonUrl: null,
    referenceDiagramUrl: null,
  },
  {
    id: 'dg5',
    type: 'diagramming',
    topic: 'M3 Systems & Security',
    isNewTopic: false,
    isTeacherReviewed: false,
    prompt:
      'Draw a basic network topology diagram for a small office: one router connected to the internet, a switch connected to the router, and three workstations connected to the switch.',
    rationale:
      'The diagram should show a clear hierarchy: Internet → Router → Switch → three Workstations, using standard network shapes/labels. The router is the single point of connection to the internet; the switch fans out to the workstations, which should not connect directly to the router.',
    reviewer: null,
    referenceLessonUrl: null,
    referenceDiagramUrl: null,
  },
];

export interface PracticeDiagrammingSession {
  sessionTitle: string;
  modeLabel: string;
  sessionNumber: number;
  questions: PracticeDiagrammingQuestion[];
  /** Keyed by question id — value is `'done'` once marked, `''` otherwise. Diagramming has no
   *  free-text/option value to check non-emptiness against, so this is the explicit
   *  answered-signal (see `<DiagrammingPractice />`'s `markedAsDone` prop). */
  answers: Record<string, { value: string; savedAt: string | null }>;
  /** Keyed by question id — draw.io XML once the real embed is wired up; empty for now. */
  diagrams: Record<string, string>;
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
const sessionStore = new Map<string, PracticeDiagrammingSession>();

function getOrSeedSession(sessionId: string): PracticeDiagrammingSession {
  const existing = sessionStore.get(sessionId);
  if (existing) return existing;

  const seeded: PracticeDiagrammingSession = {
    ...PLACEHOLDER_SESSION_META,
    questions: DIAGRAMMING_PLACEHOLDER_QUESTIONS,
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
 * @description Stub for `GET /student/practice/diagramming-sessions/:sessionId` (not yet
 * implemented — the real endpoint would be driven by `progress-sync/`'s adaptive item routing for
 * Zen Mode, or the Study Roadmap's topic scoping for Study Area). Resolves a deep-cloned copy of
 * the in-memory placeholder session after a short simulated delay, so `useQuery`'s `pending`
 * status is actually visible in the UI.
 */
export async function fetchPracticeDiagrammingSession(
  sessionId: string,
): Promise<PracticeDiagrammingSession> {
  await delay(500);
  return structuredClone(getOrSeedSession(sessionId));
}

/** @description Stub for `PUT /student/practice/diagramming-sessions/:sessionId/diagrams/:questionId`
 *  — TODO swap for a real `fetch()` once draw.io's `postMessage` autosave is wired up. */
export async function saveDiagram(
  sessionId: string,
  questionId: string,
  xml: string,
): Promise<void> {
  await delay(300);
  const session = getOrSeedSession(sessionId);
  session.diagrams[questionId] = xml;
}

/** @description Stub for `PUT /student/practice/diagramming-sessions/:sessionId/answers/:questionId`
 *  — TODO swap for a real `fetch()` once that route exists. */
export async function setMarkedAsDone(
  sessionId: string,
  questionId: string,
  done: boolean,
): Promise<void> {
  await delay(300);
  const session = getOrSeedSession(sessionId);
  session.answers[questionId] = { value: done ? 'done' : '', savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/diagramming-sessions/:sessionId/notes/:questionId`
 *  — TODO swap for a real `fetch()` once that route exists. */
export async function saveNotes(
  sessionId: string,
  questionId: string,
  value: string,
): Promise<void> {
  await delay(400);
  const session = getOrSeedSession(sessionId);
  session.notes[questionId] = { value, savedAt: new Date().toISOString() };
}

/** @description Stub for `PUT /student/practice/diagramming-sessions/:sessionId/flags/:questionId`
 *  — TODO swap for a real `fetch()` call. */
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

/** @description Stub for
 *  `PUT /student/practice/diagramming-sessions/:sessionId/self-assessment/:questionId` — TODO
 *  swap for a real `fetch()` call. A student's own self-rating, never compared across students
 *  (design rule #1) and distinct from the server-computed mastery estimate. */
export async function setSelfAssessment(
  sessionId: string,
  questionId: string,
  value: PracticeSelfAssessment,
): Promise<void> {
  await delay(150);
  const session = getOrSeedSession(sessionId);
  session.selfAssessments[questionId] = value;
}
