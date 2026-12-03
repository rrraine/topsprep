import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { QuestionType, SessionMode, SessionStatus, type PracticeSession } from '@topsprep/db';
import {
  CODE_ANSWER_MAX_CHARS,
  DIAGRAM_ANSWER_MAX_CHARS,
  MOCK_EXAM_DURATION_SECONDS,
  MOCK_EXAM_SCORE_RANGE_MARGIN,
  MOCK_EXAM_SUBJECTS,
  MOCK_EXAM_TOTAL_ITEMS,
  MOCK_EXAM_TOTAL_POINTS,
  PRACTICAL_CODE_LANGUAGES,
  topcitGoalLevelLabel,
  type ItemGradingResult,
  type MockExamAttempt,
  type MockExamBenchmark,
  type MockExamBiggestGainTopic,
  type MockExamEligibility,
  type MockExamHistoryEntry,
  type MockExamHistoryOverview,
  type MockExamQuestion,
  type MockExamResult,
  type MockExamStructure,
  type StartMockExamResult,
  type StudentPracticeItem,
  type SubmitMockExamResult,
  type TopcitModuleCode,
} from '@topsprep/types';
import {
  ContentBankService,
  GradingService,
  maxPointsFor,
  parsePracticeItemAnswer,
  type GradableItemRecord,
} from '../content-bank/index.js';
import {
  ProgressSyncService,
  startOfStudyWeek,
  type MockExamResponseInput,
} from '../progress-sync/index.js';
import { PrismaService } from '../prisma/index.js';
import {
  baselineEstimates,
  estimatesAsOf,
  sectionPercents,
  subjectPercents,
} from '../roadmap/index.js';
import {
  assemblePaper,
  canAssemblePaper,
  scorePaper,
  type PaperItemType,
  type PaperScore,
  type ScoredSlot,
} from './mock-exam-blueprint.util.js';
import { buildBenchmark, type BenchmarkReport } from './mock-exam-benchmark.util.js';
import { examHistoryScore, masteryImpliedScore } from './score-aggregation.util.js';

/** Answers arriving this long after the deadline still count — network latency on the last save. */
const SUBMISSION_GRACE_MS = 60_000;

/** Parallel grading calls at submit — bounded so one submission can't flood the AI API/Judge0. */
const GRADING_CONCURRENCY = 4;

/**
 * Per-account cooldown after a submitted Mock Exam before another attempt can start. One
 * submission can trigger an AI-grading call for every answered Description/Critical Thinking item
 * at once — a volume no per-request throttle on `submit` can see — so this paces how soon the
 * *next* batch can be triggered, rather than how many times `submit` itself can be called.
 * Doesn't touch "unlimited attempts, one open at a time" (CLOSED_DECISIONS.md, 2026-10-31) — a
 * student can still take as many Mock Exams as they want, just not back-to-back instantly.
 */
const MOCK_EXAM_COOLDOWN_MS = 30 * 60 * 1000;

const MOCK_EXAM_TITLE = 'TOPCIT Mock Exam';

/** "since Oct 1" style label for the Dashboard Goal tab's score-change row. */
const SCORE_CHANGE_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'Asia/Manila',
});

/** `MockExamItem.answer` — the autosaved value, plus the language for coding items. */
interface StoredAnswer {
  value: string;
  language?: string;
}

export const MOCK_EXAM_STRUCTURE: MockExamStructure = {
  totalItems: MOCK_EXAM_TOTAL_ITEMS,
  totalPoints: MOCK_EXAM_TOTAL_POINTS,
  durationMinutes: MOCK_EXAM_DURATION_SECONDS / 60,
  subjects: MOCK_EXAM_SUBJECTS.map(({ code, name, itemCount, points }) => ({
    code,
    name,
    itemCount,
    points,
  })),
};

function readStoredAnswer(value: unknown): StoredAnswer | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.value !== 'string') return null;
  return {
    value: record.value,
    ...(typeof record.language === 'string' ? { language: record.language } : {}),
  };
}

function deadlineOf(session: PracticeSession): Date {
  // `PracticeSession.timeLimitSeconds` was removed from the schema — Mock Exam's time limit is
  // always the fixed 150 minutes now, never a stored/variable value.
  return new Date(session.startedAt.getTime() + MOCK_EXAM_DURATION_SECONDS * 1000);
}

/** The blueprint/scoring util works in the official `"M1"`-`"M4"` TOPCIT subject codes;
 *  `MockExamItem.domainId` stores the FK. Converts the blueprint's code to a `Domain.id` for
 *  the write side — `Domain.code` follows the same `M${id}` convention (seed-assigned), so this
 *  is a cheap parse rather than a lookup query. */
function domainIdFromCode(code: string): number {
  return Number(code.slice(1));
}

/** Maps a routed item onto the Mock Exam templates — answer keys never included. Description
 *  and Critical Thinking use the free-text (short-answer) panel. */
const ITEM_TYPE_LABEL: Record<StudentPracticeItem['content']['type'], string> = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  description: 'Descriptive',
  'critical-thinking': 'Critical thinking',
  diagram: 'Diagram design',
  code: 'Program design',
};

/** The paper slot's subject — always one of `MOCK_EXAM_SUBJECTS`, since `assemblePaper` only
 *  ever fills slots from that blueprint. */
function subjectOf(subjectCode: string): (typeof MOCK_EXAM_SUBJECTS)[number] {
  const subject = MOCK_EXAM_SUBJECTS.find((candidate) => candidate.code === subjectCode);
  if (!subject)
    throw new InternalServerErrorException(`Unknown Mock Exam subject code: ${subjectCode}`);
  return subject;
}

function toMockExamQuestion(item: StudentPracticeItem, subjectCode: string): MockExamQuestion {
  const content = item.content;
  const subject = subjectOf(subjectCode);
  const common = {
    id: item.id,
    subjectCode: subject.code,
    subjectName: subject.name,
    points: item.maxPoints,
    typeLabel: ITEM_TYPE_LABEL[content.type],
    context: item.context ?? null,
  };
  if (content.type === 'multiple-choice') {
    return { ...common, type: 'mcq', prompt: item.question, options: content.options };
  }
  // Practical items: the student view of the content carries only the kind (never the model
  // diagram/code) — keep it that way, the Mock Exam gives zero feedback during the attempt.
  if (content.type === 'diagram' || content.type === 'code') {
    return {
      ...common,
      type: content.type,
      practicalKind: content.practicalKind,
      prompt: item.question,
    };
  }
  return {
    ...common,
    type: 'short-answer',
    prompt: item.question,
    ...(content.type === 'short-answer' && content.requiredCount > 1
      ? { requiredCount: content.requiredCount }
      : {}),
    ...((content.type === 'description' || content.type === 'critical-thinking') &&
    content.subQuestionCount
      ? { subQuestionCount: content.subQuestionCount }
      : {}),
  };
}

/** The raw `answer` body `parsePracticeItemAnswer` expects, built from a saved free-form value. */
function toRawAnswer(item: GradableItemRecord, stored: StoredAnswer): Record<string, unknown> {
  const content = item.content;
  switch (content.type) {
    case 'multiple-choice':
      return { type: 'multiple-choice', selectedOptionId: stored.value };
    case 'short-answer': {
      const answers = stored.value
        .split(/[\n,;]+/)
        .map((entry) => entry.trim())
        .filter(Boolean);
      return { type: 'short-answer', answers: answers.length > 0 ? answers : [stored.value] };
    }
    case 'description':
      return { type: 'description', text: stored.value };
    case 'critical-thinking':
      return { type: 'critical-thinking', text: stored.value };
    case 'diagram':
      return { type: 'diagram', xml: stored.value };
    case 'code':
      return { type: 'code', code: stored.value, language: stored.language ?? 'python' };
  }
}

async function mapWithConcurrency<T, R>(
  values: T[],
  limit: number,
  task: (value: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(values.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, values.length) }, async () => {
    while (next < values.length) {
      const index = next;
      next += 1;
      results[index] = await task(values[index]!);
    }
  });
  await Promise.all(workers);
  return results;
}

/** One of the student's own Mock Exam reports, for their result notification. */
export interface OwnMockExamReportSummary {
  attemptId: string;
  submittedAt: Date;
  projectedScore: number;
  readinessLabel: string;
}

/** One report's scores without the student — the Admin's aggregate Mock Exam notification. */
export interface PlatformMockExamReport {
  generatedAt: Date;
  projectedScore: number;
  readinessLevel: number;
}

/**
 * @description The Mock Exam (SRS UC-3.3): a full-length paper on the official TOPCIT structure —
 * 75 items, 150 minutes, scored to 1000 points by official subject weights. No attempt limit —
 * only one attempt can be in progress at a time.
 *
 * No feedback leaves this service during the attempt (design rule #5): the attempt view carries
 * no answer keys and saving an answer returns nothing. Grading runs only at submission, which
 * records every answer through Progress Sync (re-ranking the Study Roadmap) and writes the
 * `MockExamReport` in the same transaction. An attempt past its deadline is auto-submitted the
 * next time it's touched, so it's always scored from what was saved.
 */
@Injectable()
export class MockExamService {
  private readonly logger = new Logger(MockExamService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly contentBank: ContentBankService,
    private readonly grading: GradingService,
    private readonly progressSync: ProgressSyncService,
  ) {}

  async getEligibility(userId: string): Promise<MockExamEligibility> {
    await this.finalizeExpiredAttempts(userId);

    const [open, lastResult] = await Promise.all([
      this.prisma.practiceSession.findFirst({
        where: { userId, mode: SessionMode.MOCK_EXAM, status: SessionStatus.IN_PROGRESS },
        orderBy: { startedAt: 'desc' },
        select: { id: true },
      }),
      this.prisma.practiceSession.findFirst({
        where: { userId, mode: SessionMode.MOCK_EXAM, mockExamReport: { isNot: null } },
        orderBy: { completedAt: 'desc' },
        select: { id: true, completedAt: true, mockExamReport: { select: { generatedAt: true } } },
      }),
    ]);

    const base = {
      inProgressAttemptId: null,
      lastResultAttemptId: lastResult?.id ?? null,
      cooldownEndsAt: null,
      structure: MOCK_EXAM_STRUCTURE,
    };

    if (open) {
      return { ...base, availability: 'in-progress', inProgressAttemptId: open.id };
    }

    if (lastResult) {
      // Guaranteed present, not reflected in Prisma's generated type — the `isNot: null` filter
      // above already requires it.
      const submittedAt = lastResult.completedAt ?? lastResult.mockExamReport!.generatedAt;
      const cooldownEndsAt = new Date(submittedAt.getTime() + MOCK_EXAM_COOLDOWN_MS);
      if (cooldownEndsAt.getTime() > Date.now()) {
        return { ...base, availability: 'cooldown', cooldownEndsAt: cooldownEndsAt.toISOString() };
      }
    }
    const candidates = await this.contentBank.listMockExamCandidates();
    if (!canAssemblePaper(toPaperCandidates(candidates))) {
      return { ...base, availability: 'insufficient-items' };
    }
    return { ...base, availability: 'available' };
  }

  /**
   * @description Starts a new attempt — or returns the student's open one if they already have
   * one, so there's never more than one attempt in progress at a time. There's no weekly limit
   * (CLOSED_DECISIONS.md) — but a fresh start (not a resume) is rejected during the
   * `MOCK_EXAM_COOLDOWN_MS` post-submission cooldown (CLOSED_DECISIONS.md, 2026-11-10). Serialized
   * per student (advisory lock) so a double click can't create two attempts.
   * @param confirmed - The student accepted the confirmation (full-length, timed).
   */
  async startAttempt(userId: string, confirmed: boolean): Promise<StartMockExamResult> {
    if (!confirmed) {
      throw new BadRequestException('Confirm before starting the Mock Exam');
    }
    await this.finalizeExpiredAttempts(userId);
    const [candidates, previous] = await Promise.all([
      this.contentBank.listMockExamCandidates(),
      this.prisma.mockExamItem.findMany({
        where: { session: { userId } },
        select: { questionId: true },
      }),
    ]);

    return this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`mock-exam:${userId}`}))`;

      const open = await tx.practiceSession.findFirst({
        where: { userId, mode: SessionMode.MOCK_EXAM, status: SessionStatus.IN_PROGRESS },
        orderBy: { startedAt: 'desc' },
        select: { id: true },
      });
      if (open) {
        return { attemptId: open.id, resumed: true };
      }

      // Resuming an open attempt (above) never touches this — the cooldown only paces how soon a
      // *new* AI-grading batch (a fresh attempt's eventual submit) can start.
      const lastResult = await tx.practiceSession.findFirst({
        where: { userId, mode: SessionMode.MOCK_EXAM, mockExamReport: { isNot: null } },
        orderBy: { completedAt: 'desc' },
        select: { completedAt: true, mockExamReport: { select: { generatedAt: true } } },
      });
      if (lastResult) {
        // Guaranteed present, not reflected in Prisma's generated type — the `isNot: null` filter
        // above already requires it.
        const submittedAt = lastResult.completedAt ?? lastResult.mockExamReport!.generatedAt;
        const remainingMs = MOCK_EXAM_COOLDOWN_MS - (Date.now() - submittedAt.getTime());
        if (remainingMs > 0) {
          throw new ConflictException(
            `You can start another Mock Exam in ${Math.ceil(remainingMs / 60_000)} minute(s).`,
          );
        }
      }

      const paper = assemblePaper(
        toPaperCandidates(candidates),
        new Set(previous.map((row) => row.questionId)),
        Math.random,
      );
      if (!paper) {
        throw new ConflictException(
          "The question bank doesn't have enough items for a full Mock Exam yet.",
        );
      }

      const session = await tx.practiceSession.create({
        data: { userId, mode: SessionMode.MOCK_EXAM },
      });
      await tx.mockExamItem.createMany({
        data: paper.map((slot, position) => ({
          sessionId: session.id,
          questionId: slot.itemId,
          position,
          domainId: domainIdFromCode(slot.subjectCode),
        })),
      });
      return { attemptId: session.id, resumed: false };
    });
  }

  /** The attempt as the exam UI renders it — questions without answer keys, saved answers, flags,
   *  and the time left. An expired attempt is auto-submitted first (then reads as submitted). */
  async getAttempt(userId: string, attemptId: string): Promise<MockExamAttempt> {
    let session = await this.loadOwnAttempt(userId, attemptId);
    if (session.status === SessionStatus.IN_PROGRESS && this.isPastGrace(session)) {
      await this.submitAttempt(userId, attemptId).catch(() => undefined);
      session = await this.loadOwnAttempt(userId, attemptId);
    }
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new ConflictException('This Mock Exam has already been submitted');
    }

    const [slots, sessionNumber] = await Promise.all([
      this.prisma.mockExamItem.findMany({
        where: { sessionId: attemptId },
        orderBy: { position: 'asc' },
      }),
      // Same rule as a session's "Mock Exam #N" results title.
      this.prisma.practiceSession.count({
        where: { userId, mode: SessionMode.MOCK_EXAM, startedAt: { lte: session.startedAt } },
      }),
    ]);
    const items = await this.contentBank.getStudentItems(slots.map((slot) => slot.questionId));
    const subjectCodeByItemId = new Map(
      slots.map((slot) => [slot.questionId, `M${slot.domainId}`]),
    );
    const deadline = deadlineOf(session);

    const answers: MockExamAttempt['answers'] = {};
    for (const slot of slots) {
      const stored = readStoredAnswer(slot.answer);
      if (stored) {
        answers[slot.questionId] = {
          value: stored.value,
          ...(stored.language ? { language: stored.language } : {}),
          savedAt: slot.savedAt?.toISOString() ?? null,
        };
      }
    }

    return {
      id: session.id,
      meta: {
        title: MOCK_EXAM_TITLE,
        subtitle: `${MOCK_EXAM_TOTAL_ITEMS} items · ${MOCK_EXAM_TOTAL_POINTS} points · ${MOCK_EXAM_DURATION_SECONDS / 60} minutes`,
        durationSeconds: Math.max(0, Math.floor((deadline.getTime() - Date.now()) / 1000)),
        endsAt: deadline.toISOString(),
        startedAt: session.startedAt.toISOString(),
        sessionNumber,
        totalSeconds: MOCK_EXAM_DURATION_SECONDS,
      },
      questions: items.map((item) =>
        toMockExamQuestion(item, subjectCodeByItemId.get(item.id) ?? ''),
      ),
      answers,
      flaggedQuestionIds: slots.filter((slot) => slot.flagged).map((slot) => slot.questionId),
    };
  }

  /** Autosaves one answer. Returns nothing about correctness — design rule #5. */
  async saveAnswer(
    userId: string,
    attemptId: string,
    itemId: string,
    answer: StoredAnswer,
  ): Promise<void> {
    await this.assertOpenForAnswers(userId, attemptId);
    await this.assertAnswerWithinItemLimits(itemId, answer);
    const { count } = await this.prisma.mockExamItem.updateMany({
      where: { sessionId: attemptId, questionId: itemId },
      data: {
        answer: { value: answer.value, ...(answer.language ? { language: answer.language } : {}) },
        savedAt: new Date(),
      },
    });
    if (count === 0) throw new NotFoundException('Item is not part of this Mock Exam');
  }

  /** The DTO caps every answer at the largest (diagram) size; code answers are capped lower and
   *  need a supported language, which only the loaded item can tell. The item is only loaded
   *  when the value is over the code cap or a language was sent, so ordinary autosaves stay cheap. */
  private async assertAnswerWithinItemLimits(itemId: string, answer: StoredAnswer): Promise<void> {
    if (answer.value.length <= CODE_ANSWER_MAX_CHARS && answer.language === undefined) return;
    const [item] = await this.contentBank.getStudentItems([itemId]);
    if (!item) return; // not part of the attempt — the write below reports it as 404
    const type = item.content.type;
    if (type === 'diagram') {
      if (answer.value.length > DIAGRAM_ANSWER_MAX_CHARS) {
        throw new BadRequestException(
          `A diagram answer can be at most ${DIAGRAM_ANSWER_MAX_CHARS} characters`,
        );
      }
    } else if (type === 'code') {
      if (answer.value.length > CODE_ANSWER_MAX_CHARS) {
        throw new BadRequestException(
          `A code answer can be at most ${CODE_ANSWER_MAX_CHARS} characters`,
        );
      }
      if (
        answer.language !== undefined &&
        !(PRACTICAL_CODE_LANGUAGES as readonly string[]).includes(answer.language)
      ) {
        throw new BadRequestException('Unsupported programming language');
      }
    }
  }

  async setFlag(
    userId: string,
    attemptId: string,
    itemId: string,
    flagged: boolean,
  ): Promise<void> {
    await this.assertOpenForAnswers(userId, attemptId);
    const { count } = await this.prisma.mockExamItem.updateMany({
      where: { sessionId: attemptId, questionId: itemId },
      data: { flagged },
    });
    if (count === 0) throw new NotFoundException('Item is not part of this Mock Exam');
  }

  /**
   * @description Grades every saved answer, scores the paper onto the 1000-point scale, writes the
   * AI narrative (or a deterministic one), then records responses, mastery, and the report in one
   * transaction. Unanswered items score 0 and aren't recorded as responses (no evidence either
   * way); an answer that fails validation scores 0 like a wrong answer.
   */
  async submitAttempt(
    userId: string,
    attemptId: string,
    unsavedAnswers: ReadonlyArray<{ questionId: string; value: string; language?: string }> = [],
  ): Promise<SubmitMockExamResult> {
    const session = await this.loadOwnAttempt(userId, attemptId);
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new ConflictException('This Mock Exam has already been submitted');
    }
    await this.applyUnsavedAnswers(attemptId, session, unsavedAnswers);

    const slots = await this.prisma.mockExamItem.findMany({
      where: { sessionId: attemptId },
      orderBy: { position: 'asc' },
      include: { domain: { select: { code: true } } },
    });
    const items = new Map(
      (await this.contentBank.getGradableItems(slots.map((slot) => slot.questionId))).map(
        (item) => [item.id, item],
      ),
    );

    const graded = await mapWithConcurrency(slots, GRADING_CONCURRENCY, async (slot) => {
      const item = items.get(slot.questionId);
      const stored = readStoredAnswer(slot.answer);
      if (!item) return null;
      const maxPoints = maxPointsFor(item.content);
      if (!stored || !stored.value.trim()) {
        return { slot, item, maxPoints, stored: null, grading: null };
      }
      let grading: ItemGradingResult;
      try {
        const answer = parsePracticeItemAnswer(item.content, toRawAnswer(item, stored));
        grading = await this.grading.grade(item, answer);
      } catch (error) {
        this.logger.warn(
          `Mock Exam answer for ${slot.questionId} not gradable: ${(error as Error).message}`,
        );
        grading = {
          status: 'graded',
          pointsAwarded: 0,
          maxPoints,
          isCorrect: false,
          methods: [],
          rubric: [],
          matchedAnswers: [],
          matchedByIndex: [],
          feedback: null,
        };
      }
      return { slot, item, maxPoints, stored, grading };
    });

    const present = graded.filter((entry): entry is NonNullable<typeof entry> => entry !== null);
    const scoredSlots: ScoredSlot[] = present.map((entry) => ({
      subjectCode: entry.slot.domain.code,
      maxPoints: entry.maxPoints,
      pointsAwarded: entry.grading?.pointsAwarded ?? null,
      ungraded: entry.grading?.status === 'ungraded',
    }));
    const score = scorePaper(scoredSlots);
    const answeredCount = present.filter((entry) => entry.stored !== null).length;
    const ungradedCount = scoredSlots.filter((slot) => slot.ungraded).length;

    const responses: MockExamResponseInput[] = present
      .filter((entry) => entry.stored !== null && entry.grading !== null)
      .map((entry) => ({
        questionId: entry.item.id,
        topicId: entry.item.topicId,
        isCorrect: entry.grading!.isCorrect,
        pointsAwarded: entry.grading!.pointsAwarded,
        maxPoints: entry.maxPoints,
        responsePayload: entry.stored,
      }));

    const submittedAt = new Date();
    await this.prisma.$transaction(async (tx) => {
      await this.progressSync.recordMockExamResponses(
        {
          userId,
          sessionId: attemptId,
          scorePercent: Math.round((score.projectedScore / MOCK_EXAM_TOTAL_POINTS) * 10_000) / 100,
          responses,
        },
        tx,
      );
      await tx.mockExamReport.create({
        data: {
          sessionId: attemptId,
          readinessEstimate: score.readinessLevel,
          projectedScore: score.projectedScore,
          perDomainBreakdown: score.subjects as unknown as object,
          answeredCount,
          totalCount: slots.length,
          ungradedCount,
          generatedAt: submittedAt,
        },
      });
    });
    return { submittedAt: submittedAt.toISOString() };
  }

  async getResult(userId: string, attemptId: string): Promise<MockExamResult> {
    const session = await this.loadOwnAttempt(userId, attemptId);
    const report = await this.prisma.mockExamReport.findUnique({ where: { sessionId: attemptId } });
    if (!report) throw new NotFoundException('No result for this Mock Exam yet');

    // Same rule as the attempt header's "Session no." / the history's "Mock Session #N".
    const sessionNumber = await this.prisma.practiceSession.count({
      where: { userId, mode: SessionMode.MOCK_EXAM, startedAt: { lte: session.startedAt } },
    });

    const subjects = (report.perDomainBreakdown as unknown as PaperScore['subjects']) ?? [];
    const endedAt = session.completedAt ?? report.generatedAt;
    return {
      attemptId,
      title: `Mock Exam #${sessionNumber}`,
      submittedAt: endedAt.toISOString(),
      elapsedSeconds: Math.min(
        MOCK_EXAM_DURATION_SECONDS,
        Math.max(0, Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000)),
      ),
      scorePercent: Math.round(report.projectedScore / 10),
      projectedScore: report.projectedScore,
      rangeLow: Math.max(0, report.projectedScore - MOCK_EXAM_SCORE_RANGE_MARGIN),
      rangeHigh: Math.min(
        MOCK_EXAM_TOTAL_POINTS,
        report.projectedScore + MOCK_EXAM_SCORE_RANGE_MARGIN,
      ),
      readinessLevel: report.readinessEstimate,
      readinessLabel:
        topcitGoalLevelLabel(report.readinessEstimate) ?? `Level ${report.readinessEstimate}`,
      answeredCount: report.answeredCount,
      totalCount: report.totalCount,
      ungradedCount: report.ungradedCount,
      competencies: subjects.map((subject) => ({
        area: subject.area,
        name: `${subject.code} · ${subject.name}`,
        scorePercent: subject.percent,
      })),
    };
  }

  /**
   * @description The Dashboard Goal tab's Total Estimated TOPCIT Score (SCREEN_SPECS S4 v4.1) and
   * its score-change row — Mock-Exam-only by design (see `CLOSED_DECISIONS.md`): `currentPoints`
   * is `examHistoryScore`'s recency-weighted mean of every past attempt, `null` until the student
   * has taken one. `scoreChangePoints`/`scoreChangeSinceLabel` diff that against the same
   * exam-only aggregate reconstructed as of the student's previous attempt; `null` together until
   * there are at least two. `roughPracticeProgress` is the separate, always-available
   * practice-mastery signal (Zen/Targeted evidence only, never Mock Exam) that backs the
   * "Rough Practice Progress" indicator shown alongside the official score, never blended into it.
   */
  async getAggregateEstimatedScore(userId: string): Promise<{
    currentPoints: number | null;
    scoreChangePoints: number | null;
    scoreChangeSinceLabel: string | null;
    roughPracticeProgress: number;
  }> {
    const reports = await this.prisma.mockExamReport.findMany({
      where: { session: { userId } },
      orderBy: { generatedAt: 'asc' },
      select: { projectedScore: true, generatedAt: true },
    });
    const topics = await this.contentBank.listSyllabusTopicsInOrder();
    const practiceEstimates = await this.progressSync.getPracticeOnlyMasteryEstimates(
      userId,
      topics.map((topic) => topic.id),
    );
    const roughPracticeProgress = masteryImpliedScore(subjectPercents(topics, practiceEstimates));

    if (reports.length === 0) {
      return {
        currentPoints: null,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        roughPracticeProgress,
      };
    }

    const currentPoints = Math.round(examHistoryScore(reports)!);

    if (reports.length < 2) {
      return {
        currentPoints,
        scoreChangePoints: null,
        scoreChangeSinceLabel: null,
        roughPracticeProgress,
      };
    }

    const previous = reports[reports.length - 2]!;
    const reportsAsOfPrevious = reports.filter(
      (report) => report.generatedAt <= previous.generatedAt,
    );
    const previousPoints = Math.round(examHistoryScore(reportsAsOfPrevious)!);

    return {
      currentPoints,
      scoreChangePoints: currentPoints - previousPoints,
      scoreChangeSinceLabel: `since ${SCORE_CHANGE_DATE_FORMATTER.format(previous.generatedAt)}`,
      roughPracticeProgress,
    };
  }

  /**
   * @description The Dashboard Benchmark tab (v4.1 — see `CLOSED_DECISIONS.md` for why this tab
   * exists despite design rule #1). Built entirely from aggregates over other students' own
   * *latest* submitted Mock Exam report (one per student, never more, so a student who retakes
   * often can't skew it), split into All users / My region / My school groups — see
   * `buildBenchmark`. `null` until the student has submitted a Mock Exam themselves.
   */
  async getBenchmark(userId: string): Promise<MockExamBenchmark | null> {
    const reportSelect = {
      projectedScore: true,
      perDomainBreakdown: true,
      session: {
        select: {
          userId: true,
          user: { select: { schoolId: true, schoolRef: { select: { name: true } }, region: true } },
        },
      },
    } as const;

    const ownLatest = await this.prisma.mockExamReport.findFirst({
      where: { session: { userId } },
      orderBy: { generatedAt: 'desc' },
      select: reportSelect,
    });
    if (!ownLatest) return null;

    // Only each student's *latest* report counts toward the benchmark, so ask Postgres for just
    // those ids (one row per student) instead of loading every report of every student on each
    // view — that scan grew with students x attempts. `DISTINCT ON (user_id)` + newest-first
    // keeps exactly one row per student. The fixed SQL has no user-supplied values.
    const latestRows = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT DISTINCT ON (s.user_id) r.id
      FROM mock_exam_reports r
      JOIN practice_sessions s ON s.id = r.session_id
      ORDER BY s.user_id, r.generated_at DESC`;
    const allReports = await this.prisma.mockExamReport.findMany({
      where: { id: { in: latestRows.map((row) => row.id) } },
      orderBy: { generatedAt: 'desc' },
      select: reportSelect,
    });

    type ReportRow = (typeof allReports)[number];
    const toBenchmarkReport = (report: ReportRow): BenchmarkReport => ({
      projectedScore: report.projectedScore,
      subjects: (report.perDomainBreakdown as unknown as PaperScore['subjects']) ?? [],
      schoolId: report.session.user.schoolId,
      schoolName: report.session.user.schoolRef?.name ?? null,
      region: report.session.user.region,
    });

    const latestByOtherUser = new Map<string, ReportRow>();
    for (const report of allReports) {
      const otherUserId = report.session.userId;
      if (otherUserId === userId || latestByOtherUser.has(otherUserId)) continue;
      latestByOtherUser.set(otherUserId, report);
    }

    return buildBenchmark(
      toBenchmarkReport(ownLatest),
      [...latestByOtherUser.values()].map(toBenchmarkReport),
    );
  }

  /**
   * @description Whether to nudge this student to take a Mock Exam this week: none started this
   * study week yet and the bank can assemble a paper. Not a limit — attempts are unlimited — just
   * the once-a-week reminder notification's trigger. A lighter read than `getEligibility` (no
   * auto-submit of expired attempts).
   */
  async isDueThisWeek(userId: string): Promise<boolean> {
    const startedThisWeek = await this.prisma.practiceSession.count({
      where: {
        userId,
        mode: SessionMode.MOCK_EXAM,
        startedAt: { gte: startOfStudyWeek(new Date()) },
      },
    });
    return startedThisWeek === 0 && (await this.isPaperPoolReady());
  }

  /** Whether the content bank has enough items per subject and type for a full paper. */
  async isPaperPoolReady(): Promise<boolean> {
    const candidates = await this.contentBank.listMockExamCandidates();
    return canAssemblePaper(toPaperCandidates(candidates));
  }

  /** This student's Mock Exam reports generated since `since`, newest first. */
  async listOwnReportsSince(userId: string, since: Date): Promise<OwnMockExamReportSummary[]> {
    const reports = await this.prisma.mockExamReport.findMany({
      where: { session: { userId }, generatedAt: { gte: since } },
      orderBy: { generatedAt: 'desc' },
      select: {
        sessionId: true,
        generatedAt: true,
        projectedScore: true,
        readinessEstimate: true,
        session: { select: { completedAt: true } },
      },
    });
    return reports.map((report) => ({
      attemptId: report.sessionId,
      submittedAt: report.session.completedAt ?? report.generatedAt,
      projectedScore: report.projectedScore,
      readinessLabel:
        topcitGoalLevelLabel(report.readinessEstimate) ?? `Level ${report.readinessEstimate}`,
    }));
  }

  /**
   * @description The student's own Mock Exam history (Progress page): every submitted attempt,
   * newest first, with the score change vs. the attempt right before it; the latest attempt's
   * score-card headline; the single topic with the largest mastery gain since the previous
   * attempt (or since baseline, for the first); and each Knowledge Map section's mastery change
   * over that same window. The "likely range" has no statistical model behind it yet — a fixed
   * margin around the latest score (`MOCK_EXAM_SCORE_RANGE_MARGIN`). The score-card headline
   * (`latest.estimatedScore`) is Mock-Exam-only (`examHistoryScore`), same as the Dashboard's
   * `getAggregateEstimatedScore` — the two must read identically everywhere. Each row in
   * `history` still shows that attempt's own raw `projectedScore`, since those are a record of
   * what each individual Mock Exam actually scored. `roughPracticeProgress` is the separate,
   * always-available practice-mastery signal (never Mock Exam evidence) — present even with zero
   * attempts, unlike `latest`, which is `null` until the first one. `biggestGainTopic`/
   * `bySectionChange` deliberately keep reading the existing all-modes `MasteryEstimate`/
   * snapshots — they describe syllabus mastery change itself, not a TOPCIT score estimate.
   */
  async getHistory(userId: string): Promise<MockExamHistoryOverview> {
    const reports = await this.prisma.mockExamReport.findMany({
      where: { session: { userId } },
      orderBy: { generatedAt: 'desc' },
      select: {
        sessionId: true,
        generatedAt: true,
        projectedScore: true,
        readinessEstimate: true,
        session: { select: { completedAt: true } },
      },
    });
    const history: MockExamHistoryEntry[] = reports.map((report, index) => {
      const older = reports[index + 1];
      return {
        attemptId: report.sessionId,
        submittedAt: (report.session.completedAt ?? report.generatedAt).toISOString(),
        projectedScore: report.projectedScore,
        readinessLabel:
          topcitGoalLevelLabel(report.readinessEstimate) ?? `Level ${report.readinessEstimate}`,
        changeFromPrevious: older ? report.projectedScore - older.projectedScore : null,
      };
    });

    const topics = await this.contentBank.listSyllabusTopicsInOrder();
    const practiceEstimates = await this.progressSync.getPracticeOnlyMasteryEstimates(
      userId,
      topics.map((topic) => topic.id),
    );
    const roughPracticeProgress = masteryImpliedScore(subjectPercents(topics, practiceEstimates));

    if (history.length === 0) {
      return {
        history,
        latest: null,
        biggestGainTopic: null,
        bySectionChange: {},
        roughPracticeProgress,
      };
    }

    // "Since the previous attempt" when there is one; otherwise since the diagnostic baseline.
    const previousAttemptAt = history[1] ? new Date(history[1]!.submittedAt) : null;
    const [estimates, snapshots] = await Promise.all([
      this.progressSync.getMasteryEstimates(userId),
      this.progressSync.getMasterySnapshots(userId),
    ]);
    const currentByTopic = new Map(estimates.map((row) => [row.topicId, row.estimate]));
    const beforeByTopic = previousAttemptAt
      ? estimatesAsOf(snapshots, previousAttemptAt)
      : baselineEstimates(snapshots).estimates;

    // Estimated TOPCIT Score is Mock-Exam-only (see CLOSED_DECISIONS.md), same as the Dashboard's
    // getAggregateEstimatedScore: a recency-weighted mean across every past attempt.
    const currentPoints = Math.round(examHistoryScore(reports)!);
    const previousPoints = previousAttemptAt
      ? Math.round(
          examHistoryScore(reports.filter((report) => report.generatedAt <= previousAttemptAt))!,
        )
      : null;

    const latest = {
      estimatedScore: currentPoints,
      rangeLow: Math.max(0, currentPoints - MOCK_EXAM_SCORE_RANGE_MARGIN),
      rangeHigh: Math.min(MOCK_EXAM_TOTAL_POINTS, currentPoints + MOCK_EXAM_SCORE_RANGE_MARGIN),
      changeFromPrevious: previousPoints === null ? 0 : currentPoints - previousPoints,
    };

    let biggestGainTopic: MockExamBiggestGainTopic | null = null;
    let bestDelta = 0;
    for (const topic of topics) {
      const current = currentByTopic.get(topic.id);
      const before = beforeByTopic.get(topic.id);
      if (current === undefined || before === undefined) continue;
      const delta = current - before;
      if (delta > bestDelta) {
        bestDelta = delta;
        biggestGainTopic = {
          domainCode: topic.areaCode as TopcitModuleCode,
          sectionNumber: topic.sectionCode,
          title: topic.name,
          subline: `${topic.areaCode} ${topic.areaName} · up to +${Math.round(delta * 100)}% mastery`,
          masteryPercent: Math.round(current * 100),
          topicId: topic.id,
        };
      }
    }

    const currentSectionPercents = sectionPercents(topics, currentByTopic);
    const beforeSectionPercents = sectionPercents(topics, beforeByTopic);
    const bySectionChange: Record<string, number> = {};
    for (const [sectionId, currentPercent] of currentSectionPercents) {
      const beforePercent = beforeSectionPercents.get(sectionId);
      if (currentPercent !== null && beforePercent !== null && beforePercent !== undefined) {
        bySectionChange[sectionId] = currentPercent - beforePercent;
      }
    }

    return { history, latest, biggestGainTopic, bySectionChange, roughPracticeProgress };
  }

  /** Every Mock Exam report generated since `since`, platform-wide — scores only, no student
   *  identity (aggregate Admin view). */
  async listReportsSince(since: Date): Promise<PlatformMockExamReport[]> {
    const reports = await this.prisma.mockExamReport.findMany({
      where: { generatedAt: { gte: since } },
      select: { generatedAt: true, projectedScore: true, readinessEstimate: true },
    });
    return reports.map((report) => ({
      generatedAt: report.generatedAt,
      projectedScore: report.projectedScore,
      readinessLevel: report.readinessEstimate,
    }));
  }

  /** Auto-submits any of this student's attempts that ran past the deadline unsubmitted. */
  private async finalizeExpiredAttempts(userId: string): Promise<void> {
    const open = await this.prisma.practiceSession.findMany({
      where: { userId, mode: SessionMode.MOCK_EXAM, status: SessionStatus.IN_PROGRESS },
    });
    for (const session of open.filter((candidate) => this.isPastGrace(candidate))) {
      await this.submitAttempt(userId, session.id).catch((error: unknown) => {
        this.logger.warn(`Auto-submit of ${session.id} failed: ${(error as Error).message}`);
      });
    }
  }

  private async loadOwnAttempt(userId: string, attemptId: string): Promise<PracticeSession> {
    const session = await this.prisma.practiceSession.findUnique({ where: { id: attemptId } });
    if (!session || session.userId !== userId || session.mode !== SessionMode.MOCK_EXAM) {
      throw new NotFoundException('Mock Exam not found');
    }
    return session;
  }

  /**
   * Stores answers the browser could not autosave (a poor connection) just before grading, so a
   * failing save never blocks Submit and those answers still count. Best effort per answer: one
   * that fails the same size/language checks as an autosave, or is for an item outside this
   * attempt, is skipped (it then grades as whatever is already saved). Nothing is written once
   * the deadline plus grace has passed — same rule as an autosave.
   */
  private async applyUnsavedAnswers(
    attemptId: string,
    session: PracticeSession,
    answers: ReadonlyArray<{ questionId: string; value: string; language?: string }>,
  ): Promise<void> {
    if (answers.length === 0 || this.isPastGrace(session)) return;
    for (const entry of answers) {
      const answer: StoredAnswer = { value: entry.value, language: entry.language };
      try {
        await this.assertAnswerWithinItemLimits(entry.questionId, answer);
        await this.prisma.mockExamItem.updateMany({
          where: { sessionId: attemptId, questionId: entry.questionId },
          data: {
            answer: {
              value: answer.value,
              ...(answer.language ? { language: answer.language } : {}),
            },
            savedAt: new Date(),
          },
        });
      } catch (error) {
        this.logger.warn(
          `Unsaved answer for ${entry.questionId} skipped at submit: ${(error as Error).message}`,
        );
      }
    }
  }

  private async assertOpenForAnswers(userId: string, attemptId: string): Promise<void> {
    const session = await this.loadOwnAttempt(userId, attemptId);
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new ConflictException('This Mock Exam has already been submitted');
    }
    if (this.isPastGrace(session)) {
      throw new ConflictException('Time is up for this Mock Exam');
    }
  }

  private isPastGrace(session: PracticeSession): boolean {
    return Date.now() > deadlineOf(session).getTime() + SUBMISSION_GRACE_MS;
  }
}

/** Maps `QuestionType` to `PaperItemType` (the official TOPCIT paper's own type labels, plus
 *  Critical Thinking's own slot — see `PAPER_TYPE_ORDER`). */
function toPaperItemType(type: QuestionType): PaperItemType {
  switch (type) {
    case QuestionType.MULTIPLE_CHOICE:
      return 'MCQ';
    case QuestionType.SHORT_ANSWER:
      return 'SHORT_ANSWER';
    case QuestionType.DESCRIPTIVE:
      return 'DESCRIPTION';
    case QuestionType.CRITICAL_THINKING:
      return 'CRITICAL_THINKING';
  }
}

function toPaperCandidate(candidate: {
  id: string;
  topicId: string;
  type: QuestionType;
  subjectCode: string;
}): { id: string; topicId: string; type: PaperItemType; subjectCode: string } {
  return { ...candidate, type: toPaperItemType(candidate.type) };
}

/** Maps every `listMockExamCandidates()` result onto `PaperCandidate` — the one place every
 *  result must pass through before reaching `canAssemblePaper`/`assemblePaper`. */
function toPaperCandidates(
  candidates: Array<{ id: string; topicId: string; type: QuestionType; subjectCode: string }>,
): Array<{ id: string; topicId: string; type: PaperItemType; subjectCode: string }> {
  return candidates.map((candidate) => toPaperCandidate(candidate));
}
