import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ItemType, SessionMode, SessionStatus, type PracticeSession } from '@topsprep/db';
import {
  MOCK_EXAM_DURATION_SECONDS,
  MOCK_EXAM_SCORE_RANGE_MARGIN,
  MOCK_EXAM_SUBJECTS,
  MOCK_EXAM_TOTAL_ITEMS,
  MOCK_EXAM_TOTAL_POINTS,
  topcitGoalLevelLabel,
  type ItemGradingResult,
  type MockExamAttempt,
  type MockExamBenchmark,
  type MockExamBenchmarkRow,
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
import { AiGatewayService } from '../ai-gateway/index.js';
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
import { baselineEstimates, estimatesAsOf, sectionPercents } from '../roadmap/index.js';
import {
  assemblePaper,
  canAssemblePaper,
  scorePaper,
  type PaperItemType,
  type PaperScore,
  type ScoredSlot,
} from './mock-exam-blueprint.util.js';

/** Answers arriving this long after the deadline still count — network latency on the last save. */
const SUBMISSION_GRACE_MS = 60_000;

/** Parallel grading calls at submit — bounded so one submission can't flood the AI API/Judge0. */
const GRADING_CONCURRENCY = 4;

/** Languages a Mock Exam coding item accepts — mirrors `execution/`'s `SUPPORTED_LANGUAGES`. */
const CODE_LANGUAGES = ['python', 'java', 'c', 'cpp', 'javascript'];
const DEFAULT_CODE_LANGUAGE = 'python';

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
  const seconds = session.timeLimitSeconds ?? MOCK_EXAM_DURATION_SECONDS;
  return new Date(session.startedAt.getTime() + seconds * 1000);
}

/** Context block above the question (markdown only — Mock Exam's plain-text templates have
 *  nowhere to show an image context yet, so that variant is dropped here, not rendered), plus
 *  the Identification answer-count hint. */
function promptOf(item: StudentPracticeItem): string {
  const content = item.content;
  const context = item.context?.type === 'text' ? item.context.markdown : null;
  const hint =
    content.type === 'short-answer' &&
    content.subtype === 'IDENTIFICATION' &&
    content.requiredCount > 1
      ? `\n\n(Give ${content.requiredCount} answers, one per line.)`
      : '';
  return `${context ? `${context}\n\n` : ''}${item.question}${hint}`;
}

/** Maps a routed item onto the Mock Exam templates — answer keys never included. Description,
 *  Critical Thinking, and Case Analysis use the free-text (short-answer) panel. */
const ITEM_TYPE_LABEL: Record<StudentPracticeItem['content']['type'], string> = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  description: 'Descriptive',
  'critical-thinking': 'Critical thinking',
  performance: 'Performance',
};

/** The paper slot's subject — always one of `MOCK_EXAM_SUBJECTS`, since `assemblePaper` only
 *  ever fills slots from that blueprint. */
function subjectOf(subjectCode: string): (typeof MOCK_EXAM_SUBJECTS)[number] {
  const subject = MOCK_EXAM_SUBJECTS.find((candidate) => candidate.code === subjectCode);
  if (!subject) throw new Error(`Unknown Mock Exam subject code: ${subjectCode}`);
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
  };
  if (content.type === 'multiple-choice') {
    return { ...common, type: 'mcq', prompt: item.question, options: content.options };
  }
  if (content.type === 'performance' && content.subtype === 'CODING') {
    return {
      ...common,
      type: 'programming',
      prompt: promptOf(item),
      constraints: [],
      languages: CODE_LANGUAGES,
      starterCodeByLanguage: {},
      testCases: content.sampleTestCases,
    };
  }
  if (content.type === 'performance' && content.subtype === 'UML_DIAGRAM') {
    return { ...common, type: 'diagramming', prompt: promptOf(item) };
  }
  return { ...common, type: 'short-answer', prompt: promptOf(item) };
}

/** The raw `answer` body `parsePracticeItemAnswer` expects, built from a saved free-form value. */
function toRawAnswer(item: GradableItemRecord, stored: StoredAnswer): Record<string, unknown> {
  const content = item.content;
  switch (content.type) {
    case 'multiple-choice':
      return { type: 'multiple-choice', selectedOptionId: stored.value };
    case 'short-answer':
      return {
        type: 'short-answer',
        answers:
          content.data.subtype === 'IDENTIFICATION'
            ? stored.value
                .split(/[\n,;]+/)
                .map((entry) => entry.trim())
                .filter(Boolean)
            : [stored.value],
      };
    case 'description':
      return { type: 'description', text: stored.value };
    case 'critical-thinking':
      // Unreachable in practice — Critical Thinking has no Mock Exam paper slot (see
      // `toPaperItemType` in mock-exam-blueprint.util.ts) — kept only so this switch stays
      // exhaustive against `GradableContent`.
      return { type: 'critical-thinking', text: stored.value };
    case 'performance':
      if (content.data.subtype === 'CODING') {
        return {
          type: 'performance',
          subtype: 'CODING',
          language: stored.language ?? DEFAULT_CODE_LANGUAGE,
          sourceCode: stored.value,
        };
      }
      if (content.data.subtype === 'UML_DIAGRAM') {
        return { type: 'performance', subtype: 'UML_DIAGRAM', diagramXml: stored.value };
      }
      return { type: 'performance', subtype: 'CASE_ANALYSIS', text: stored.value };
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

function fallbackNarrative(score: PaperScore, label: string): string {
  const ranked = [...score.subjects].sort((a, b) => b.percent - a.percent);
  const best = ranked[0];
  const weakest = ranked[ranked.length - 1];
  return (
    `Your projected score is ${score.projectedScore} / 1000 (${label}), estimated from this ` +
    `app's own practice items. ` +
    (best && weakest && best.code !== weakest.code
      ? `Your strongest subject was ${best.name} (${best.percent}%); focus next on ` +
        `${weakest.name} (${weakest.percent}%) — your Study Plan has been re-ranked to match.`
      : 'Your Study Plan has been re-ranked from these results.')
  );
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
    private readonly aiGateway: AiGatewayService,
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
        select: { id: true },
      }),
    ]);

    const base = {
      inProgressAttemptId: null,
      lastResultAttemptId: lastResult?.id ?? null,
      structure: MOCK_EXAM_STRUCTURE,
    };

    if (open) {
      return { ...base, availability: 'in-progress', inProgressAttemptId: open.id };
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
   * (CLOSED_DECISIONS.md). Serialized per student (advisory lock) so a double click can't create
   * two attempts.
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
        select: { itemId: true },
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

      const paper = assemblePaper(
        toPaperCandidates(candidates),
        new Set(previous.map((row) => row.itemId)),
        Math.random,
      );
      if (!paper) {
        throw new ConflictException(
          "The question bank doesn't have enough items for a full Mock Exam yet.",
        );
      }

      const session = await tx.practiceSession.create({
        data: {
          userId,
          mode: SessionMode.MOCK_EXAM,
          timeLimitSeconds: MOCK_EXAM_DURATION_SECONDS,
        },
      });
      await tx.mockExamItem.createMany({
        data: paper.map((slot, position) => ({
          sessionId: session.id,
          itemId: slot.itemId,
          position,
          subjectCode: slot.subjectCode,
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
      // Same rule as a session's "Mock Session #N" results title.
      this.prisma.practiceSession.count({
        where: { userId, mode: SessionMode.MOCK_EXAM, startedAt: { lte: session.startedAt } },
      }),
    ]);
    const items = await this.contentBank.getStudentItems(slots.map((slot) => slot.itemId));
    const subjectCodeByItemId = new Map(slots.map((slot) => [slot.itemId, slot.subjectCode]));
    const deadline = deadlineOf(session);

    const answers: MockExamAttempt['answers'] = {};
    for (const slot of slots) {
      const stored = readStoredAnswer(slot.answer);
      if (stored) {
        answers[slot.itemId] = {
          value: stored.value,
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
        totalSeconds: session.timeLimitSeconds ?? MOCK_EXAM_DURATION_SECONDS,
      },
      questions: items.map((item) =>
        toMockExamQuestion(item, subjectCodeByItemId.get(item.id) ?? ''),
      ),
      answers,
      flaggedQuestionIds: slots.filter((slot) => slot.flagged).map((slot) => slot.itemId),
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
    const { count } = await this.prisma.mockExamItem.updateMany({
      where: { sessionId: attemptId, itemId },
      data: {
        answer: { value: answer.value, ...(answer.language ? { language: answer.language } : {}) },
        savedAt: new Date(),
      },
    });
    if (count === 0) throw new NotFoundException('Item is not part of this Mock Exam');
  }

  async setFlag(
    userId: string,
    attemptId: string,
    itemId: string,
    flagged: boolean,
  ): Promise<void> {
    await this.assertOpenForAnswers(userId, attemptId);
    const { count } = await this.prisma.mockExamItem.updateMany({
      where: { sessionId: attemptId, itemId },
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
  async submitAttempt(userId: string, attemptId: string): Promise<SubmitMockExamResult> {
    const session = await this.loadOwnAttempt(userId, attemptId);
    if (session.status !== SessionStatus.IN_PROGRESS) {
      throw new ConflictException('This Mock Exam has already been submitted');
    }

    const slots = await this.prisma.mockExamItem.findMany({
      where: { sessionId: attemptId },
      orderBy: { position: 'asc' },
    });
    const items = new Map(
      (await this.contentBank.getGradableItems(slots.map((slot) => slot.itemId))).map((item) => [
        item.id,
        item,
      ]),
    );

    const graded = await mapWithConcurrency(slots, GRADING_CONCURRENCY, async (slot) => {
      const item = items.get(slot.itemId);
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
          `Mock Exam answer for ${slot.itemId} not gradable: ${(error as Error).message}`,
        );
        grading = {
          status: 'graded',
          pointsAwarded: 0,
          maxPoints,
          isCorrect: false,
          methods: [],
          rubric: [],
          matchedAnswers: [],
          testCases: null,
          feedback: null,
        };
      }
      return { slot, item, maxPoints, stored, grading };
    });

    const present = graded.filter((entry): entry is NonNullable<typeof entry> => entry !== null);
    const scoredSlots: ScoredSlot[] = present.map((entry) => ({
      subjectCode: entry.slot.subjectCode,
      maxPoints: entry.maxPoints,
      pointsAwarded: entry.grading?.pointsAwarded ?? null,
      ungraded: entry.grading?.status === 'ungraded',
    }));
    const score = scorePaper(scoredSlots);
    const label = topcitGoalLevelLabel(score.readinessLevel) ?? `Level ${score.readinessLevel}`;
    const answeredCount = present.filter((entry) => entry.stored !== null).length;
    const ungradedCount = scoredSlots.filter((slot) => slot.ungraded).length;

    const aiNarrative = await this.aiGateway.writeMockExamReport({
      projectedScore: score.projectedScore,
      readinessLabel: label,
      answeredCount,
      totalCount: slots.length,
      subjects: score.subjects.map(({ name, percent }) => ({ name, percent })),
    });

    const responses: MockExamResponseInput[] = present
      .filter((entry) => entry.stored !== null && entry.grading !== null)
      .map((entry) => ({
        itemId: entry.item.id,
        topicId: entry.item.topicId,
        countsTowardMastery: true,
        isCorrect: entry.grading!.isCorrect,
        pointsAwarded: entry.grading!.pointsAwarded,
        maxPoints: entry.maxPoints,
        responsePayload: entry.stored,
        gradingDetail: entry.grading,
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
          narrative: aiNarrative ?? fallbackNarrative(score, label),
          model: aiNarrative ? 'ai-gateway' : null,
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

    const subjects = (report.perDomainBreakdown as unknown as PaperScore['subjects']) ?? [];
    const endedAt = session.completedAt ?? report.generatedAt;
    return {
      attemptId,
      title: MOCK_EXAM_TITLE,
      submittedAt: endedAt.toISOString(),
      elapsedSeconds: Math.min(
        MOCK_EXAM_DURATION_SECONDS,
        Math.max(0, Math.round((endedAt.getTime() - session.startedAt.getTime()) / 1000)),
      ),
      scorePercent: Math.round(report.projectedScore / 10),
      projectedScore: report.projectedScore,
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
      narrative: report.narrative,
    };
  }

  /** The student's most recent Mock Exam projected score (0–1000), or `null` before their first. */
  async getLatestProjectedScore(userId: string): Promise<number | null> {
    const report = await this.prisma.mockExamReport.findFirst({
      where: { session: { userId } },
      orderBy: { generatedAt: 'desc' },
      select: { projectedScore: true },
    });
    return report?.projectedScore ?? null;
  }

  /**
   * @description The Dashboard Goal tab's score-change row (SCREEN_SPECS S4 v4.1): the latest
   * Mock Exam's projected score against the one right before it. `null` together until there are
   * at least two attempts to compare.
   */
  async getScoreChangeSincePrevious(
    userId: string,
  ): Promise<{ changePoints: number | null; sinceLabel: string | null }> {
    const [latest, previous] = await this.prisma.mockExamReport.findMany({
      where: { session: { userId } },
      orderBy: { generatedAt: 'desc' },
      take: 2,
      select: { projectedScore: true, generatedAt: true },
    });
    if (!latest || !previous) return { changePoints: null, sinceLabel: null };
    return {
      changePoints: latest.projectedScore - previous.projectedScore,
      sinceLabel: `since ${SCORE_CHANGE_DATE_FORMATTER.format(previous.generatedAt)}`,
    };
  }

  /**
   * @description The Dashboard Benchmark tab (v4.1 — see `CLOSED_DECISIONS.md` for why this one
   * tab exists despite design rule #1). Built entirely from aggregates over other students' own
   * *latest* submitted Mock Exam report (one per student, never more, so a student who retakes
   * often can't skew it): a percentile rank, a 0–1000 score-distribution histogram, and this
   * student's own M1–M4 percentages against the benchmark population's averages. `null` until the
   * student has submitted a Mock Exam themselves.
   */
  async getBenchmark(userId: string): Promise<MockExamBenchmark | null> {
    const ownLatest = await this.prisma.mockExamReport.findFirst({
      where: { session: { userId } },
      orderBy: { generatedAt: 'desc' },
      select: { projectedScore: true, perDomainBreakdown: true },
    });
    if (!ownLatest) return null;

    const allReports = await this.prisma.mockExamReport.findMany({
      orderBy: { generatedAt: 'desc' },
      select: {
        projectedScore: true,
        perDomainBreakdown: true,
        session: { select: { userId: true } },
      },
    });

    const latestByOtherUser = new Map<string, (typeof allReports)[number]>();
    for (const report of allReports) {
      const otherUserId = report.session.userId;
      if (otherUserId === userId || latestByOtherUser.has(otherUserId)) continue;
      latestByOtherUser.set(otherUserId, report);
    }
    const benchmarkReports = [...latestByOtherUser.values()];
    const sampleSize = benchmarkReports.length;

    const scores = benchmarkReports.map((report) => report.projectedScore);
    const atOrBelow = scores.filter((score) => score <= ownLatest.projectedScore).length;
    const percentile = sampleSize === 0 ? 100 : Math.round((atOrBelow / sampleSize) * 100);

    const BUCKET_COUNT = 12;
    const curve = Array.from({ length: BUCKET_COUNT }, () => 0);
    for (const score of scores) {
      const bucket = Math.min(
        BUCKET_COUNT - 1,
        Math.floor((score / MOCK_EXAM_TOTAL_POINTS) * BUCKET_COUNT),
      );
      curve[bucket] = (curve[bucket] ?? 0) + 1;
    }

    const ownSubjects = (ownLatest.perDomainBreakdown as unknown as PaperScore['subjects']) ?? [];
    const rows: MockExamBenchmarkRow[] = MOCK_EXAM_SUBJECTS.map((subject) => {
      const own = ownSubjects.find((entry) => entry.code === subject.code);
      const otherPercents = benchmarkReports
        .map((report) => {
          const subjects = (report.perDomainBreakdown as unknown as PaperScore['subjects']) ?? [];
          return subjects.find((entry) => entry.code === subject.code)?.percent;
        })
        .filter((percent): percent is number => percent !== undefined);
      const benchmarkPercent =
        otherPercents.length === 0
          ? 0
          : Math.round(
              otherPercents.reduce((sum, percent) => sum + percent, 0) / otherPercents.length,
            );
      return {
        code: subject.code,
        name: subject.name,
        yourPercent: Math.round(own?.percent ?? 0),
        benchmarkPercent,
      };
    });

    return { yourScore: ownLatest.projectedScore, percentile, sampleSize, curve, rows };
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
   * margin around the latest score (`MOCK_EXAM_SCORE_RANGE_MARGIN`).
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

    if (history.length === 0) {
      return { history, latest: null, biggestGainTopic: null, bySectionChange: {} };
    }

    const latest = {
      estimatedScore: history[0]!.projectedScore,
      rangeLow: Math.max(0, history[0]!.projectedScore - MOCK_EXAM_SCORE_RANGE_MARGIN),
      rangeHigh: Math.min(
        MOCK_EXAM_TOTAL_POINTS,
        history[0]!.projectedScore + MOCK_EXAM_SCORE_RANGE_MARGIN,
      ),
      changeFromPrevious: history[0]!.changeFromPrevious ?? 0,
    };

    // "Since the previous attempt" when there is one; otherwise since the diagnostic baseline.
    const previousAttemptAt = history[1] ? new Date(history[1]!.submittedAt) : null;
    const [topics, estimates, snapshots] = await Promise.all([
      this.contentBank.listSyllabusTopicsInOrder(),
      this.progressSync.getMasteryEstimates(userId),
      this.progressSync.getMasterySnapshots(userId),
    ]);
    const currentByTopic = new Map(
      estimates.filter((row) => row.observationCount > 0).map((row) => [row.topicId, row.estimate]),
    );
    const beforeByTopic = previousAttemptAt
      ? estimatesAsOf(snapshots, previousAttemptAt)
      : baselineEstimates(snapshots).estimates;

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

    return { history, latest, biggestGainTopic, bySectionChange };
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

/** Maps `ItemType` (the `PracticeItem` schema's enum) to `PaperItemType` (the official TOPCIT
 *  paper's own type labels) — the two diverge now: `CRITICAL_THINKING` isn't one of the four
 *  question types the real exam structure/score weights are defined over
 *  (`MOCK_EXAM_TYPE_SCORE_WEIGHTS`), so it has no paper slot and is filtered out by callers before
 *  this runs (see the `.filter` at every `toPaperCandidate` call site). */
function toPaperItemType(type: Exclude<ItemType, 'CRITICAL_THINKING'>): PaperItemType {
  switch (type) {
    case ItemType.MULTIPLE_CHOICE:
      return 'MCQ';
    case ItemType.SHORT_ANSWER:
      return 'SHORT_ANSWER';
    case ItemType.DESCRIPTIVE:
      return 'DESCRIPTION';
    case ItemType.PERFORMANCE:
      return 'PERFORMANCE';
  }
}

function toPaperCandidate(candidate: {
  id: string;
  topicId: string;
  type: Exclude<ItemType, 'CRITICAL_THINKING'>;
  subjectCode: string;
}): { id: string; topicId: string; type: PaperItemType; subjectCode: string } {
  return { ...candidate, type: toPaperItemType(candidate.type) };
}

/** Drops Critical Thinking candidates (no paper slot — see `toPaperItemType`) before mapping the
 *  rest onto `PaperCandidate`. The one place every `listMockExamCandidates()` result must pass
 *  through before reaching `canAssemblePaper`/`assemblePaper`. */
function toPaperCandidates(
  candidates: Array<{ id: string; topicId: string; type: ItemType; subjectCode: string }>,
): Array<{ id: string; topicId: string; type: PaperItemType; subjectCode: string }> {
  return candidates
    .filter((candidate) => candidate.type !== ItemType.CRITICAL_THINKING)
    .map((candidate) => toPaperCandidate(candidate as Parameters<typeof toPaperCandidate>[0]));
}
