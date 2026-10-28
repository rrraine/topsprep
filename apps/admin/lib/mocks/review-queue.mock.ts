/**
 * Sample data behind the Review queue until its backend ships. Behaves like the planned API: it
 * decides what the viewer may do with each question (approve, reject, edit, send for review) with
 * the same rules the server will enforce, and logs every action to the activity history. Lives in
 * memory, so it resets on a full page reload. Delete this file once `review-queue-api.ts` calls the
 * real endpoints.
 *
 * Every question here is original, written against the syllabus topic it names. None is a real
 * TOPCIT exam item (design rule #2).
 */
import type {
  ContentBankItemContent,
  CreateContentBankItemInput,
  QuestionBankActivityEvent,
  QuestionBankActivityKind,
  QuestionBankActivityPage,
  QuestionBankActivityQuery,
  QuestionBankActivitySummary,
  ReviewActionPermission,
  ReviewPerson,
  ReviewQueueItem,
  ReviewQueueListResponse,
  ReviewQueueStatus,
  ReviewQueueView,
} from '@topsprep/types';
import {
  DESCRIPTION_POINTS,
  MCQ_POINTS,
  QUESTION_BANK_ACTIVITY_KINDS,
  SHORT_ANSWER_POINTS,
} from '@topsprep/types';
import { getSessionIdentity } from '@topsprep/ui/session';

const ME = 'me';
const PEOPLE: Record<string, string> = {
  'p-carla': 'Carla Santos',
  'p-ben': 'Ben Reyes',
  'p-dana': 'Dana Lim',
};
const LATENCY_MS = 300;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const MANILA_OFFSET = 8 * HOUR;
const EXCERPT_LENGTH = 90;
const DEFAULT_PAGE_SIZE = 10;

interface StoredItem {
  id: string;
  question: string;
  explanation: string;
  difficulty: ReviewQueueItem['difficulty'];
  origin: ReviewQueueItem['origin'];
  topic: ReviewQueueItem['topic'];
  moduleCode: string;
  status: ReviewQueueStatus;
  submittedById: string | null;
  lastEditedById: string | null;
  submittedAt: number;
  updatedAt: number;
  rejection: { reason: string; byId: string; at: number } | null;
  content: ContentBankItemContent;
}

interface StoredEvent {
  id: string;
  kind: QuestionBankActivityKind;
  actorId: string;
  questionExcerpt: string | null;
  topicName: string | null;
  count: number;
  reason: string | null;
  /** The question's author, for "about your question". */
  authorId: string | null;
  at: number;
}

const wait = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));
const ago = (ms: number): number => Date.now() - ms;
let nextId = 1;
const newId = (prefix: string): string => `${prefix}-${nextId++}`;

function myName(): string {
  const identity = getSessionIdentity();
  const name = [identity?.firstName, identity?.lastName].filter(Boolean).join(' ');
  return name || identity?.email || 'You';
}

function person(id: string): ReviewPerson {
  return { id, name: id === ME ? myName() : (PEOPLE[id] ?? 'Unknown'), isYou: id === ME };
}

function excerpt(question: string): string {
  const flat = question.replace(/\s+/g, ' ').trim();
  return flat.length <= EXCERPT_LENGTH ? flat : `${flat.slice(0, EXCERPT_LENGTH - 1).trimEnd()}…`;
}

const topic = (code: string, name: string): ReviewQueueItem['topic'] => ({
  id: `topic-${code}`,
  code,
  name,
});

function mcq(options: string[], answerIndex: number): ContentBankItemContent {
  const letters = ['A', 'B', 'C', 'D', 'E', 'F'];
  return {
    type: 'multiple-choice',
    options: options.map((text, index) => ({ id: letters[index] ?? String(index), text })),
    answer: letters[answerIndex] ?? 'A',
  };
}

const items: StoredItem[] = [
  {
    id: 'rq-1',
    question:
      'In a relation R(A, B, C), the dependencies A → B and B → C hold. Which dependency follows from them by transitivity?',
    explanation:
      'Transitivity says that if A determines B and B determines C, then A determines C. Nothing lets C or B determine A.',
    difficulty: 'easy',
    origin: 'ai-drafted',
    topic: topic('2.2.3', 'Functional Dependency'),
    moduleCode: 'M2',
    status: 'under-review',
    submittedById: null,
    lastEditedById: null,
    submittedAt: ago(3 * DAY),
    updatedAt: ago(3 * DAY),
    rejection: null,
    content: mcq(['A → C', 'C → A', 'B → A', 'C → B'], 0),
  },
  {
    id: 'rq-2',
    question: 'Which data structure gives constant average-time lookup of a value by its key?',
    explanation:
      'A hash table maps a key straight to a bucket, so a lookup takes O(1) time on average. The others need O(n) or O(log n).',
    difficulty: 'easy',
    origin: 'human-authored',
    topic: topic('1.2.1', 'Data Structure'),
    moduleCode: 'M1',
    status: 'under-review',
    submittedById: 'p-carla',
    lastEditedById: 'p-carla',
    submittedAt: ago(2 * DAY + 5 * HOUR),
    updatedAt: ago(2 * DAY + 5 * HOUR),
    rejection: null,
    content: mcq(['Hash table', 'Linked list', 'Binary heap', 'Sorted array'], 0),
  },
  {
    id: 'rq-3',
    question:
      'A start-up expects its traffic to jump tenfold during each product launch. Explain how cloud elasticity helps it, and name one cost risk it should watch.',
    explanation:
      'Elasticity adds servers automatically as demand rises and removes them afterwards, so the start-up pays for extra capacity only during launches. A cost risk: autoscaling without upper limits can run up a large bill if traffic (or a bug) keeps it scaled out.',
    difficulty: 'medium',
    origin: 'human-authored',
    topic: topic('3.3.2', 'Cloud Computing Fundamentals'),
    moduleCode: 'M3',
    status: 'under-review',
    submittedById: 'p-ben',
    lastEditedById: 'p-ben',
    submittedAt: ago(1 * DAY + 2 * HOUR),
    updatedAt: ago(1 * DAY + 2 * HOUR),
    rejection: null,
    content: {
      type: 'description',
      description: { scenario: null, leniencyLevel: 'standard' },
    },
  },
  {
    id: 'rq-4',
    question: 'An activity on a project schedule has zero total float. What does that tell you?',
    explanation:
      'Zero total float means the activity is on the critical path: any delay to it delays the whole project by the same amount.',
    difficulty: 'medium',
    origin: 'human-authored',
    topic: topic('4.5.2', 'Critical Path Method'),
    moduleCode: 'M4',
    status: 'under-review',
    submittedById: ME,
    lastEditedById: ME,
    submittedAt: ago(20 * HOUR),
    updatedAt: ago(20 * HOUR),
    rejection: null,
    content: mcq(
      [
        'It can start late without affecting the project end date',
        'It is on the critical path',
        'It has no predecessors',
        'It has already been completed',
      ],
      1,
    ),
  },
  {
    id: 'rq-5',
    question:
      'What is the worst-case time complexity of quicksort when the pivot is always the smallest element?',
    explanation:
      'Each partition then removes only one element, so quicksort makes n levels of recursion with O(n) work each: O(n²).',
    difficulty: 'medium',
    origin: 'ai-drafted',
    topic: topic('1.2.2', 'Algorithm'),
    moduleCode: 'M1',
    status: 'under-review',
    submittedById: null,
    lastEditedById: ME,
    submittedAt: ago(4 * DAY),
    updatedAt: ago(6 * HOUR),
    rejection: null,
    content: mcq(['O(n log n)', 'O(n²)', 'O(n)', 'O(log n)'], 1),
  },
  {
    id: 'rq-6',
    question:
      'Give the term for the attribute, or set of attributes, that uniquely identifies each row in a table.',
    explanation: 'A primary key uniquely identifies every row and can never be empty.',
    difficulty: 'easy',
    origin: 'human-authored',
    topic: topic('2.2.2', 'Data Modeling'),
    moduleCode: 'M2',
    status: 'rejected',
    submittedById: ME,
    lastEditedById: ME,
    submittedAt: ago(5 * DAY),
    updatedAt: ago(1 * DAY),
    rejection: {
      reason:
        'Two terms fit this wording: primary key and candidate key. Please narrow it, e.g. "the key the designer chose to identify rows", or accept both answers.',
      byId: 'p-carla',
      at: ago(1 * DAY),
    },
    content: {
      type: 'short-answer',
      shortAnswer: {
        subtype: 'IDENTIFICATION',
        requiredCount: 1,
        answers: [{ id: 1, text: 'Primary key', aliases: ['PK'] }],
      },
    },
  },
  {
    id: 'rq-7',
    question: 'Which network device forwards frames using MAC addresses?',
    explanation: '',
    difficulty: 'easy',
    origin: 'human-authored',
    topic: topic('3.4.1', 'Network Devices'),
    moduleCode: 'M3',
    status: 'rejected',
    submittedById: 'p-carla',
    lastEditedById: 'p-carla',
    submittedAt: ago(6 * DAY),
    updatedAt: ago(2 * DAY),
    rejection: {
      reason:
        'The explanation is empty. Add a sentence on why a switch (not a router) works with MAC addresses.',
      byId: 'p-ben',
      at: ago(2 * DAY),
    },
    content: mcq(['Router', 'Switch', 'Hub', 'Modem'], 1),
  },
  {
    id: 'rq-8',
    question: 'Identify two risks in this project and propose a response for each.',
    explanation:
      'Good answers name concrete risks (late data migration, staff not trained in time) and match each to a response type: avoid, transfer, mitigate or accept.',
    difficulty: 'hard',
    origin: 'human-authored',
    topic: topic('4.5.4', 'Risk Management Concepts'),
    moduleCode: 'M4',
    status: 'draft',
    submittedById: ME,
    lastEditedById: ME,
    submittedAt: ago(8 * HOUR),
    updatedAt: ago(8 * HOUR),
    rejection: null,
    content: {
      type: 'performance',
      performance: {
        subtype: 'CASE_ANALYSIS',
        scenario:
          'A school is moving its enrolment system to a new vendor two weeks before enrolment opens.',
        modelAnswer:
          'Risk 1: data from the old system is not migrated in time. Response: mitigate by running a trial migration this week. Risk 2: registrar staff are not ready for the new screens. Response: mitigate with short training sessions and a fallback paper form.',
        rubric: {
          gradingLevel: 'standard',
          maxPoints: 10,
          criteria: [
            {
              id: 'c1',
              label: 'Identifies two relevant risks',
              points: 5,
              excellent: 'Two specific risks tied to the scenario.',
              satisfactory: 'Two risks, one generic.',
              unsatisfactory: 'One relevant risk.',
              poor: 'Risks unrelated to the scenario.',
              incorrect: 'No risks identified.',
            },
            {
              id: 'c2',
              label: 'Proposes a fitting response for each',
              points: 5,
              excellent: 'Each response fits its risk and is actionable.',
              satisfactory: 'Responses fit but are vague.',
              unsatisfactory: 'Only one response fits.',
              poor: 'Responses do not address the risks.',
              incorrect: 'No responses given.',
            },
          ],
        },
      },
    },
  },
  {
    id: 'rq-9',
    question: 'Which practice most directly supports software reuse?',
    explanation:
      'Small components with well-defined interfaces can be used again in other systems without changes. The other options make code harder to reuse.',
    difficulty: 'medium',
    origin: 'ai-drafted',
    topic: topic('1.1.2', 'Software Reuse'),
    moduleCode: 'M1',
    status: 'under-review',
    submittedById: 'p-dana',
    lastEditedById: 'p-dana',
    submittedAt: ago(9 * HOUR),
    updatedAt: ago(9 * HOUR),
    rejection: null,
    content: mcq(
      [
        'Designing components with clear, documented interfaces',
        'Copying code between projects and editing it',
        'Hard-coding configuration values',
        'Putting all logic in one large module',
      ],
      0,
    ),
  },
];

function seedEvent(
  kind: QuestionBankActivityKind,
  actorId: string,
  hoursAgo: number,
  question: string | null,
  topicName: string | null,
  extra: Partial<Pick<StoredEvent, 'count' | 'reason' | 'authorId'>> = {},
): StoredEvent {
  return {
    id: newId('ev'),
    kind,
    actorId,
    questionExcerpt: question ? excerpt(question) : null,
    topicName,
    count: extra.count ?? 1,
    reason: extra.reason ?? null,
    authorId: extra.authorId ?? null,
    at: ago(hoursAgo * HOUR),
  };
}

const events: StoredEvent[] = [
  seedEvent('added', 'p-dana', 9, items[8]!.question, 'Software Reuse', { authorId: 'p-dana' }),
  seedEvent('added', ME, 8, items[7]!.question, 'Risk Management Concepts', { authorId: ME }),
  seedEvent('edited', ME, 6, items[4]!.question, 'Algorithm'),
  seedEvent('submitted', ME, 20, items[3]!.question, 'Critical Path Method', { authorId: ME }),
  seedEvent('rejected', 'p-carla', 24, items[5]!.question, 'Data Modeling', {
    reason: items[5]!.rejection!.reason,
    authorId: ME,
  }),
  seedEvent('added', 'p-ben', 26, items[2]!.question, 'Cloud Computing Fundamentals', {
    authorId: 'p-ben',
  }),
  seedEvent('imported', 'p-carla', 30, null, null, { count: 12 }),
  seedEvent('approved', 'p-ben', 34, 'Which SQL clause filters groups after aggregation?', 'SQL', {
    authorId: 'p-carla',
  }),
  seedEvent('rejected', 'p-ben', 48, items[6]!.question, 'Network Devices', {
    reason: items[6]!.rejection!.reason,
    authorId: 'p-carla',
  }),
  seedEvent('added', 'p-carla', 53, items[1]!.question, 'Data Structure', { authorId: 'p-carla' }),
  seedEvent(
    'approved',
    ME,
    60,
    'What does a load balancer distribute across servers?',
    'Client/Server Architecture',
    { authorId: 'p-dana' },
  ),
  seedEvent('deleted', 'p-ben', 70, 'Which port does HTTP use by default?', 'Network Devices'),
  seedEvent(
    'moved-to-draft',
    'p-dana',
    75,
    'Define scope creep in one sentence.',
    'Scope Management Concepts',
    {
      authorId: 'p-dana',
    },
  ),
  seedEvent(
    'approved',
    'p-carla',
    80,
    'Which normal form removes partial dependencies?',
    'Functional Dependency',
    {
      authorId: ME,
    },
  ),
  seedEvent('imported', 'p-dana', 96, null, null, { count: 8 }),
  seedEvent(
    'added',
    'p-ben',
    120,
    'Name one benefit of a code review.',
    'Background to and Purpose of Software Engineering',
    {
      authorId: 'p-ben',
    },
  ),
  seedEvent(
    'approved',
    'p-ben',
    150,
    'What is the purpose of a quality audit?',
    'Quality Management Concepts',
    {
      authorId: 'p-carla',
    },
  ),
  seedEvent(
    'rejected',
    'p-carla',
    170,
    'Which layer of the OSI model routes packets?',
    'Network Devices',
    {
      reason: 'Two options were the same layer with different names. Please replace one.',
      authorId: 'p-dana',
    },
  ),
  seedEvent(
    'edited',
    'p-dana',
    190,
    'Explain the role of a data dictionary.',
    'Database Implementation Process',
  ),
  seedEvent(
    'deleted',
    'p-ben',
    220,
    'Which keyword starts a SQL query?',
    'Relational Table Conversion',
  ),
  seedEvent(
    'approved',
    'p-dana',
    260,
    'What does big data velocity describe?',
    'Big Data Fundamentals',
    {
      authorId: ME,
    },
  ),
];

// ── Permissions (mirror the rules the API will enforce) ──────────────────────────────────────────

const allow: ReviewActionPermission = { allowed: true, reason: null };
const deny = (reason: string): ReviewActionPermission => ({ allowed: false, reason });

function permissionsFor(item: StoredItem): ReviewQueueItem['actions'] {
  const isAuthor = item.submittedById === ME;
  const underReview = item.status === 'under-review';
  return {
    approve: !underReview
      ? deny('Only questions under review can be approved.')
      : isAuthor
        ? deny('You submitted this question, so someone else has to approve it.')
        : item.lastEditedById === ME
          ? deny('You made the last edit, so someone else has to check and approve it.')
          : allow,
    reject: !underReview
      ? deny('Only questions under review can be rejected.')
      : isAuthor
        ? deny("It's your own question: edit it instead, or ask someone else to review it.")
        : allow,
    edit: allow,
    submit:
      item.status === 'under-review'
        ? deny('It is already under review.')
        : isAuthor || item.submittedById === null
          ? allow
          : deny('Only its author can send it for review again.'),
  };
}

function pointsFor(content: ContentBankItemContent): number {
  switch (content.type) {
    case 'multiple-choice':
      return MCQ_POINTS;
    case 'short-answer':
      return SHORT_ANSWER_POINTS;
    case 'description':
      return DESCRIPTION_POINTS;
    case 'performance':
      return content.performance.subtype === 'CASE_ANALYSIS'
        ? content.performance.rubric.maxPoints
        : content.performance.totalScore;
  }
}

function toItem(item: StoredItem): ReviewQueueItem {
  return {
    id: item.id,
    question: item.question,
    explanation: item.explanation,
    type: item.content.type,
    performanceSubtype:
      item.content.type === 'performance' ? item.content.performance.subtype : undefined,
    difficulty: item.difficulty,
    origin: item.origin,
    points: pointsFor(item.content),
    topic: item.topic,
    moduleCode: item.moduleCode,
    status: item.status,
    submittedBy: item.submittedById ? person(item.submittedById) : null,
    lastEditedBy: item.lastEditedById ? person(item.lastEditedById) : null,
    submittedAt: new Date(item.submittedAt).toISOString(),
    updatedAt: new Date(item.updatedAt).toISOString(),
    rejection: item.rejection
      ? {
          reason: item.rejection.reason,
          by: person(item.rejection.byId),
          at: new Date(item.rejection.at).toISOString(),
        }
      : null,
    content: item.content,
    actions: permissionsFor(item),
  };
}

const IN_VIEW: Record<ReviewQueueView, (item: StoredItem) => boolean> = {
  'to-review': (item) => item.status === 'under-review' && item.submittedById !== ME,
  mine: (item) => item.submittedById === ME,
  rejected: (item) => item.status === 'rejected',
};

function log(
  kind: QuestionBankActivityKind,
  item: StoredItem,
  extra: Partial<Pick<StoredEvent, 'reason'>> = {},
): void {
  events.unshift({
    id: newId('ev'),
    kind,
    actorId: ME,
    questionExcerpt: excerpt(item.question),
    topicName: item.topic.name,
    count: 1,
    reason: extra.reason ?? null,
    authorId: item.submittedById,
    at: Date.now(),
  });
}

function find(id: string): StoredItem {
  const item = items.find((candidate) => candidate.id === id);
  if (!item) throw new Error('This question is no longer in the review queue.');
  return item;
}

function ensure(permission: ReviewActionPermission): void {
  if (!permission.allowed) throw new Error(permission.reason ?? "You can't do that.");
}

// ── Queue ──────────────────────────────────────────────────────────────────────────────────────

export async function mockFetchReviewQueue(
  view: ReviewQueueView,
): Promise<ReviewQueueListResponse> {
  await wait();
  const listed = items.filter(IN_VIEW[view]);
  // The queue is first come, first served; your own and rejected lists show the latest first.
  listed.sort((a, b) =>
    view === 'to-review' ? a.submittedAt - b.submittedAt : b.updatedAt - a.updatedAt,
  );
  return {
    items: listed.map(toItem),
    counts: {
      'to-review': items.filter(IN_VIEW['to-review']).length,
      mine: items.filter(IN_VIEW.mine).length,
      rejected: items.filter(IN_VIEW.rejected).length,
    },
  };
}

export async function mockApprove(id: string): Promise<void> {
  await wait();
  const item = find(id);
  ensure(permissionsFor(item).approve);
  log('approved', item);
  // Published questions leave the queue (they live in the Content Bank from now on).
  items.splice(items.indexOf(item), 1);
}

export async function mockReject(id: string, reason: string): Promise<void> {
  await wait();
  const item = find(id);
  ensure(permissionsFor(item).reject);
  item.status = 'rejected';
  item.rejection = { reason, byId: ME, at: Date.now() };
  item.updatedAt = Date.now();
  log('rejected', item, { reason });
}

export async function mockSubmit(id: string): Promise<void> {
  await wait();
  const item = find(id);
  ensure(permissionsFor(item).submit);
  item.status = 'under-review';
  item.rejection = null;
  item.submittedAt = Date.now();
  item.updatedAt = Date.now();
  log('submitted', item);
}

function toContent(input: CreateContentBankItemInput): ContentBankItemContent {
  switch (input.type) {
    case 'multiple-choice':
      return {
        type: 'multiple-choice',
        options: input.options ?? [],
        answer: input.correctAnswer ?? '',
      };
    case 'short-answer':
      return {
        type: 'short-answer',
        shortAnswer: input.shortAnswer ?? { subtype: 'WRITTEN' },
      };
    case 'description':
      return {
        type: 'description',
        description: input.description ?? { scenario: null, leniencyLevel: 'standard' },
      };
    case 'performance':
      if (!input.performance) throw new Error('Performance questions need their details.');
      return { type: 'performance', performance: input.performance };
  }
}

export async function mockUpdate(id: string, input: CreateContentBankItemInput): Promise<void> {
  await wait();
  const item = find(id);
  ensure(permissionsFor(item).edit);
  item.question = input.question;
  item.explanation = input.explanation;
  item.difficulty = input.difficulty;
  item.origin = input.origin ?? item.origin;
  if (input.topic && input.topic !== item.topic.name) {
    item.topic = { id: input.topicId ?? item.topic.id, code: item.topic.code, name: input.topic };
  }
  item.content = toContent(input);
  item.lastEditedById = ME;
  item.updatedAt = Date.now();
  log('edited', item);
}

// ── Activity ───────────────────────────────────────────────────────────────────────────────────

function toEvent(event: StoredEvent): QuestionBankActivityEvent {
  return {
    id: event.id,
    kind: event.kind,
    actor: person(event.actorId),
    questionExcerpt: event.questionExcerpt,
    topicName: event.topicName,
    count: event.count,
    reason: event.reason,
    aboutYourQuestion: event.authorId === ME,
    occurredAt: new Date(event.at).toISOString(),
  };
}

/** Monday 00:00 of the current study week (Asia/Manila), as a UTC timestamp. */
function startOfManilaWeek(now: number): number {
  const local = new Date(now + MANILA_OFFSET);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  return (
    Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysSinceMonday) -
    MANILA_OFFSET
  );
}

const isoDate = (manilaMidnight: number): string =>
  new Date(manilaMidnight + MANILA_OFFSET).toISOString().slice(0, 10);

export async function mockFetchActivitySummary(): Promise<QuestionBankActivitySummary> {
  await wait();
  const weekStart = startOfManilaWeek(Date.now());
  const thisWeek = events.filter((event) => event.at >= weekStart);

  const counts = Object.fromEntries(
    QUESTION_BANK_ACTIVITY_KINDS.map((kind) => [kind, 0]),
  ) as Record<QuestionBankActivityKind, number>;
  const byPerson = new Map<
    string,
    { added: number; approved: number; rejected: number; edited: number }
  >();
  for (const event of thisWeek) {
    counts[event.kind] += event.count;
    const tally = byPerson.get(event.actorId) ?? { added: 0, approved: 0, rejected: 0, edited: 0 };
    if (event.kind === 'added' || event.kind === 'imported') tally.added += event.count;
    if (event.kind === 'approved') tally.approved += 1;
    if (event.kind === 'rejected') tally.rejected += 1;
    if (event.kind === 'edited') tally.edited += 1;
    byPerson.set(event.actorId, tally);
  }

  const total = (tally: {
    added: number;
    approved: number;
    rejected: number;
    edited: number;
  }): number => tally.added + tally.approved + tally.rejected + tally.edited;
  return {
    weekStart: isoDate(weekStart),
    weekEnd: isoDate(weekStart + 6 * DAY),
    counts,
    people: [...byPerson.entries()]
      .map(([id, tally]) => ({ person: person(id), ...tally }))
      .filter((entry) => total(entry) > 0)
      .sort((a, b) => total(b) - total(a)),
  };
}

export async function mockFetchActivity(
  query: QuestionBankActivityQuery,
): Promise<QuestionBankActivityPage> {
  await wait();
  const matching = events
    .filter((event) => !query.kind || event.kind === query.kind)
    .filter((event) => !query.actorId || event.actorId === query.actorId)
    .filter((event) => !query.mine || event.authorId === ME)
    .sort((a, b) => b.at - a.at);
  const start = Number(query.cursor ?? 0);
  const limit = query.limit ?? DEFAULT_PAGE_SIZE;
  const page = matching.slice(start, start + limit);
  return {
    items: page.map(toEvent),
    nextCursor: start + limit < matching.length ? String(start + limit) : null,
  };
}

/** Everyone who appears in the activity, for the history's person filter. */
export function mockActivityPeople(): ReviewPerson[] {
  return [ME, ...Object.keys(PEOPLE)].map(person);
}
