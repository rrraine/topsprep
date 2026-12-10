import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { SessionMode, SessionStatus } from '@topsprep/db';
import type {
  AiGradingBudgetStatus,
  CodeExecutionRequest,
  CodeExecutionResult,
  PreAssessmentResult,
  PreAssessmentReview,
  PreAssessmentView,
  SubmitPreAssessmentRequest,
  ItemGradingResult,
  KnowledgeMapOverview,
  LibraryOverview,
  LibraryTopicQuestionsPage,
  MockExamHistoryOverview,
  PracticeAreaOverview,
  SimulationExamOption,
  PracticeConfig,
  PracticeRecentSession,
  StudyProfileRadar,
  MockExamRunResult,
  NextPracticeItemsResult,
  OpenSimulationSessionResult,
  PracticeAnswerResult,
  PracticeItemAnswer,
  PracticeResponseResult,
  PracticeResponseWithheld,
  SimulationResumeState,
  SimulationSavedAnswer,
  PracticeSessionSummary,
  ReportProblemPayload,
  RunCodeContext,
  SessionResult,
  SessionResultItemDetail,
  StudentDashboardOverview,
  StudentPracticeItem,
  StudentProfileOverview,
  StudyPlanOverview,
  TopicMasteryEstimate,
} from '@topsprep/types';
import {
  MOCK_EXAM_SUBJECTS,
  TOPCIT_LEVEL_SCORE_FLOORS,
  topcitGoalLevelLabel,
  topcitLevelForScore,
  type TopcitModuleCode,
} from '@topsprep/types';
import { AiGatewayService } from '../ai-gateway/index.js';
import { AuthService } from '../auth/index.js';
import {
  ContentBankService,
  GradingService,
  PreAssessmentService,
  maxPointsFor,
  parsePracticeItemAnswer,
  toAnswerReveal,
  validFreeTextPartCount,
  type GradableContent,
} from '../content-bank/index.js';
import { AppConfigService } from '../config/index.js';
import { ExecutionService } from '../execution/index.js';
import { SchoolService, type SchoolSuggestion } from '../school/index.js';
import { SupportService } from '../support/index.js';
import {
  ProgressSyncService,
  startOfStudyWeek,
  toStudyDayKey,
  withholdsSimulationFeedback,
  type AnswerStats,
  type StoredPreAssessmentResult,
  type RecentSessionInfo,
  type StudyActivitySummary,
  type TopicMasteryResult,
} from '../progress-sync/index.js';
import { MockExamService } from '../mock-exam/index.js';
import { RedisRateLimiterService } from '../redis/index.js';
import { ProgressInsightsService, RoadmapService, targetMasteryFor } from '../roadmap/index.js';
import { daysUntilExamFrom, toExamCountdown } from './exam-countdown.util.js';
import {
  buildLibraryOverview,
  buildLibraryTopicQuestionsPage,
  libraryPercentByTopic,
} from './library-overview.util.js';
import { withPaperPoints, withPaperSlot } from './simulation-exam.util.js';
import { studyDaysUntilExam } from './study-days-remaining.util.js';
import {
  buildSessionResult,
  buildSessionResultFeedback,
  buildSessionResultItemDetail,
  targetedSessionLabel,
} from './session-result.util.js';

const MAX_EXAM_DATE_YEARS_AHEAD = 5;

/** The whole body of an answer/reveal response while a Simulation Exam withholds feedback. */
const WITHHELD_RESULT: PracticeResponseWithheld = { saved: true, feedbackWithheld: true };

// Today's Mission is one Study Area round on the roadmap's top topic — about ten items in the
// roadmap's per-topic time estimate.
const MISSION_ITEM_COUNT = 10;
// The Review tab's Recent sessions list paginates this client-side (`PbPagination`, Standards
// §6.10, 5 per page) — the backend hands over the student's whole session history up to this cap
// rather than just one page's worth.
const RECENT_SESSION_HISTORY_LIMIT = 200;

const SESSION_DATE_FORMATTER = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'Asia/Manila',
});
const SESSION_TIME_FORMATTER = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
  timeZone: 'Asia/Manila',
});
const MISSION_MINUTES = 20;
// "Up next" hero card is a carousel capped at this many slides.
const UP_NEXT_CAROUSEL_SIZE = 3;

// Per-account AI-grading budget — a little above AiCallThrottleGuard's 20/5min, since a practice
// session answers items back-to-back, but still a hard ceiling on billed AI calls per account.
const AI_GRADING_WINDOW_MS = 600_000;
const AI_GRADING_LIMIT = 30;

/** MCQ and Short Answer (always exact-match now) grade deterministically; Description/Critical
 *  Thinking and the Practical Playground kinds (diagram, code) reach the AI. */
function mayCallAi(content: GradableContent): boolean {
  return (
    content.type === 'description' ||
    content.type === 'critical-thinking' ||
    content.type === 'diagram' ||
    content.type === 'code'
  );
}

interface StudentModuleStatus {
  module: string;
  ready: boolean;
  authModuleReachable: boolean;
}

interface StartedSession {
  id: string;
  startedAt: Date;
}

@Injectable()
export class StudentService {
  constructor(
    private readonly authService: AuthService,
    private readonly executionService: ExecutionService,
    private readonly progressSyncService: ProgressSyncService,
    private readonly contentBankService: ContentBankService,
    private readonly gradingService: GradingService,
    private readonly roadmapService: RoadmapService,
    private readonly rateLimiter: RedisRateLimiterService,
    private readonly appConfig: AppConfigService,
    private readonly mockExamService: MockExamService,
    private readonly progressInsightsService: ProgressInsightsService,
    private readonly supportService: SupportService,
    private readonly preAssessmentService: PreAssessmentService,
    private readonly schoolService: SchoolService,
    private readonly aiGateway: AiGatewayService,
  ) {}

  /** Onboarding/Account › Profile's school typeahead. See `SchoolService.suggest`'s doc comment. */
  suggestSchools(query: string): Promise<SchoolSuggestion[]> {
    return this.schoolService.suggest(query);
  }

  getModuleStatus(): StudentModuleStatus {
    return {
      module: 'student',
      ready: true,
      authModuleReachable: this.authService.getModuleStatus().ready,
    };
  }

  /**
   * @description Runs a coding submission through the Execution Service (Judge0). Thin
   * pass-through for now — a later ticket adds the real flow (resolve the practice item, use its
   * stored hidden test cases, record the attempt in Progress Sync).
   *
   * When `context` is `mock-exam`, the full `CodeExecutionResult` from `execution/` is reduced to
   * a verdict-free `MockExamRunResult` here, before it ever reaches the controller — so a student
   * cannot read pass/fail off the network response mid-attempt (design rule #5). `execution/`
   * stays context-agnostic; the withholding is this module's responsibility.
   */
  runCode(request: CodeExecutionRequest, context?: 'practice'): Promise<CodeExecutionResult>;
  runCode(request: CodeExecutionRequest, context: 'mock-exam'): Promise<MockExamRunResult>;
  async runCode(
    request: CodeExecutionRequest,
    context: RunCodeContext = 'practice',
  ): Promise<CodeExecutionResult | MockExamRunResult> {
    const result = await this.executionService.run(request);
    return context === 'mock-exam' ? redactRunResultForMockExam(result) : result;
  }

  async startPracticeSession(
    userId: string,
    mode: SessionMode,
    config?: PracticeConfig,
  ): Promise<StartedSession> {
    // A Mock Exam starts only through the mock-exam routes, which keep one attempt open at a time
    // and assemble the fixed TOPCIT blueprint — never as a bare session here.
    if (mode === SessionMode.MOCK_EXAM) {
      throw new BadRequestException('Start a Mock Exam from the Mock Exam page');
    }
    const session = await this.progressSyncService.startSession(userId, mode, config);
    return { id: session.id, startedAt: session.startedAt };
  }

  /** @description The student's open Simulation Exam attempt (for "Resume attempt"), if any. */
  async getOpenSimulationSession(userId: string): Promise<OpenSimulationSessionResult> {
    const open = await this.progressSyncService.getOpenSimulationSession(userId);
    return open
      ? { session: { ...open, startedAt: open.startedAt.toISOString() } }
      : { session: null };
  }

  /** @description "Start over": abandons the student's own open Simulation Exam attempt. */
  async abandonSimulationSession(userId: string, sessionId: string): Promise<void> {
    await this.progressSyncService.abandonSimulationSession(userId, sessionId);
  }

  /**
   * @description Everything needed to reopen an in-progress Simulation Exam attempt with its
   * answers, owner-only. For `check: 'end'` this is only the student's own submitted answers and
   * the paper order — never a key, explanation, correctness or score (the base read selects only
   * the payload, and no review read is used). For `check: 'each'` it also carries the feedback
   * the student already saw, rebuilt from the stored response.
   */
  async getSimulationResumeState(
    userId: string,
    sessionId: string,
  ): Promise<SimulationResumeState> {
    const base = await this.progressSyncService.getSimulationResumeBase(userId, sessionId);
    const answeredIds = base.answers.map((answer) => answer.questionId);
    const items = answeredIds.length
      ? await this.contentBankService.getStudentItems(answeredIds)
      : [];
    const itemById = new Map(items.map((item) => [item.id, item]));

    const feedbackById = new Map<string, PracticeResponseResult>();
    if (base.check === 'each') {
      const details = await this.progressSyncService.getSessionResponseDetails(userId, sessionId);
      for (const detail of details) {
        if (detail.answered)
          feedbackById.set(detail.questionId, buildSessionResultFeedback(detail));
      }
    }

    const answers: SimulationSavedAnswer[] = [];
    for (const answer of base.answers) {
      const item = itemById.get(answer.questionId);
      if (!item) continue;
      answers.push({
        item: withPaperSlot(
          withPaperPoints(item, base.paperPoints.get(answer.questionId)),
          base.paperSlots.find((slot) => slot.questionId === answer.questionId),
        ),
        submittedAnswer: (answer.responsePayload as PracticeItemAnswer | null) ?? null,
        result: base.check === 'each' ? (feedbackById.get(answer.questionId) ?? null) : null,
      });
    }
    return {
      check: base.check,
      paperOrder: base.paperOrder,
      paperSlots: base.paperSlots,
      answers,
    };
  }

  async completePracticeSession(
    userId: string,
    sessionId: string,
    viewedItemIds: string[],
  ): Promise<void> {
    await this.progressSyncService.completeSession(userId, sessionId, viewedItemIds);
  }

  /** The Knowledge Map — the student's own mastery over the whole syllabus tree. */
  async getKnowledgeMap(userId: string): Promise<KnowledgeMapOverview> {
    const user = await this.authService.findSafeUserById(userId);
    return this.progressInsightsService.getKnowledgeMap(userId, user.goalCompetencyLevel);
  }

  /** The Study Profile Radar — current subject profile vs. the student's baseline and last week. */
  async getStudyProfileRadar(userId: string): Promise<StudyProfileRadar> {
    const user = await this.authService.findSafeUserById(userId);
    return this.progressInsightsService.getStudyProfileRadar(userId, user.goalCompetencyLevel);
  }

  /** @description The Simulation Exams a student can start (complete papers only). */
  listSimulationExams(): Promise<SimulationExamOption[]> {
    return this.progressSyncService.listAvailableSimulationExams();
  }

  /**
   * @description The Practice page: the last few completed Study Area, Zen, and Mock Exam sessions,
   * and whether Zen Mode is recommended (no mixed practice completed yet this study week).
   */
  async getPracticeAreaOverview(userId: string): Promise<PracticeAreaOverview> {
    const [sessions, hadZenThisWeek] = await Promise.all([
      this.progressSyncService.getRecentSessions(userId, RECENT_SESSION_HISTORY_LIMIT),
      this.progressSyncService.hasCompletedSessionSince(
        userId,
        SessionMode.ZEN,
        startOfStudyWeek(new Date()),
      ),
    ]);
    return {
      recentSessions: sessions.map(toRecentSession),
      isZenModeRecommended: !hadZenThisWeek,
    };
  }

  /** The session header and resume state for a Study Area/Zen page. */
  async getPracticeSession(userId: string, sessionId: string): Promise<PracticeSessionSummary> {
    const summary = await this.progressSyncService.getPracticeSessionSummary(userId, sessionId);
    return { ...summary, startedAt: summary.startedAt.toISOString() };
  }

  /**
   * @description The next adaptively routed items for a Study Area/Zen session — `progress-sync/`
   * picks the ids (two-tier routing against the student's mastery and goal), `content-bank/`
   * serves them with every answer key stripped.
   */
  async getNextPracticeItems(
    userId: string,
    sessionId: string,
    count: number,
    servedItemIds: string[],
  ): Promise<NextPracticeItemsResult> {
    const user = await this.authService.findSafeUserById(userId);
    const routed = await this.progressSyncService.routeNextItemIds({
      userId,
      sessionId,
      count,
      servedItemIds,
      targetMastery: targetMasteryFor(user.goalCompetencyLevel),
    });
    // A Simulation Exam serves each question at its paper points, not its own fixed points.
    const items = (await this.contentBankService.getStudentItems(routed.itemIds)).map((item) =>
      withPaperSlot(
        withPaperPoints(item, routed.paperPoints?.[item.id]),
        routed.paperSlots?.[item.id],
      ),
    );
    // Remembered so Results can list questions the student was given but skipped.
    await this.progressSyncService.recordServedItems(
      userId,
      sessionId,
      items.map((item) => item.id),
    );
    return { items, exhausted: routed.exhausted };
  }

  /**
   * @description Reveal-as-miss: showing the answer before answering records the item as
   * answered incorrectly (0 points), so peeking can't inflate mastery, then returns the same
   * reveal a graded answer would. The item can't be answered again in this session afterwards.
   */
  async revealPracticeItem(
    userId: string,
    sessionId: string,
    itemId: string,
  ): Promise<PracticeAnswerResult> {
    const item = await this.contentBankService.getGradableItem(itemId);
    const session = await this.progressSyncService.assertPracticeSessionOpen(userId, sessionId);

    // A Simulation Exam scores out of the paper's points, so a peek is a miss out of those too.
    const paperPoints = await this.progressSyncService.getPaperPoints(session.config, itemId);
    const maxPoints = paperPoints ?? maxPointsFor(item.content);
    const grading: ItemGradingResult = {
      status: 'graded',
      pointsAwarded: 0,
      maxPoints,
      isCorrect: false,
      methods: ['revealed'],
      rubric: [],
      matchedAnswers: [],
      matchedByIndex: [],
      feedback: null,
    };
    const mastery = await this.progressSyncService.recordPracticeResponse({
      userId,
      sessionId,
      questionId: itemId,
      topicId: item.topicId,
      isCorrect: false,
      pointsAwarded: 0,
      maxPoints,
      responsePayload: { revealed: true },
    });

    if (withholdsSimulationFeedback(session.config)) return WITHHELD_RESULT;
    return {
      grading,
      reveal: toAnswerReveal(item.content),
      explanation: item.aiExplanationText,
      mastery: mastery ? toTopicMasteryEstimate(mastery) : null,
    };
  }

  /** One published item, answer keys stripped — what a Study Area/Zen session renders. */
  async getPracticeItem(itemId: string): Promise<StudentPracticeItem> {
    return this.contentBankService.getStudentItem(itemId);
  }

  /**
   * @description The Study Area/Zen answer loop: validate the session (before any grading cost),
   * validate the answer against the item, grade server-side, persist the response, and — for
   * MCQ/short-answer — update the topic's mastery estimate, which re-ranks the Study Roadmap on
   * its next read. Responds with the grade, the answer key, and the author's explanation; Study
   * Area/Zen reveal feedback per item, so this route never serves a Mock Exam (design rule #5 —
   * `assertPracticeSessionOpen` rejects that mode).
   */
  async submitPracticeResponse(
    userId: string,
    sessionId: string,
    itemId: string,
    rawAnswer: Record<string, unknown>,
  ): Promise<PracticeAnswerResult> {
    const item = await this.contentBankService.getGradableItem(itemId);
    const session = await this.progressSyncService.assertPracticeSessionOpen(userId, sessionId);
    const paperPoints = await this.progressSyncService.getPaperPoints(session.config, itemId);

    const answer = parsePracticeItemAnswer(item.content, rawAnswer);
    // Only the subquestions the deterministic gate clears reach the AI (`GradingService` grades
    // each one independently) — the budget charge mirrors that exactly, one use per part that
    // will actually call the AI, 0 if none will.
    // A Simulation Exam is exempt from the per-account brake (the paper bounds its AI spend, and
    // a 429 mid-attempt would drop the answer); the app-wide AI throttle still applies.
    if (paperPoints === null && mayCallAi(item.content)) {
      const validParts = validFreeTextPartCount(item.content, answer);
      if (validParts > 0) await this.chargeAiGradingBudget(userId, validParts);
    }
    const grading =
      paperPoints === null
        ? await this.gradingService.grade(item, answer)
        : await this.gradingService.grade(item, answer, { maxPoints: paperPoints });

    const mastery = await this.progressSyncService.recordPracticeResponse({
      userId,
      sessionId,
      questionId: itemId,
      topicId: item.topicId,
      isCorrect: grading.isCorrect,
      pointsAwarded: grading.pointsAwarded,
      maxPoints: grading.maxPoints,
      responsePayload: answer,
    });

    // A Simulation Exam with `check: 'end'` saves and grades the answer but tells the browser
    // nothing about it until the attempt is completed (design rule 5's spirit, server-enforced).
    if (withholdsSimulationFeedback(session.config)) return WITHHELD_RESULT;
    return {
      grading,
      reveal: toAnswerReveal(item.content),
      explanation: item.aiExplanationText,
      mastery: mastery ? toTopicMasteryEstimate(mastery) : null,
    };
  }

  /**
   * @description Read-only peek at the Zen/Targeted AI-grading budget `chargeAiGradingBudget`
   * charges against — what the tokens-left bar (session header, Dashboard, Review tab) renders.
   * Never increments the count itself, so reading it never costs the student a use. Also reports
   * `available` — app-wide, from `AiGatewayService.isAiAvailable()` — so the bar can show a fixed
   * "AI is not available right now" state once the AI's own quota is exhausted, regardless of how
   * much of this account's own budget is left.
   */
  async getAiGradingBudget(userId: string): Promise<AiGradingBudgetStatus> {
    if (this.appConfig.isTest) {
      return {
        remaining: AI_GRADING_LIMIT,
        limit: AI_GRADING_LIMIT,
        percentRemaining: 100,
        resetsInSeconds: 0,
        available: true,
      };
    }
    const [{ totalHits, timeToExpire }, available] = await Promise.all([
      this.rateLimiter.peek('ai-grading', userId),
      this.aiGateway.isAiAvailable(),
    ]);
    const remaining = Math.max(0, AI_GRADING_LIMIT - totalHits);
    return {
      remaining,
      limit: AI_GRADING_LIMIT,
      percentRemaining: Math.round((remaining / AI_GRADING_LIMIT) * 100),
      resetsInSeconds: timeToExpire,
      available,
    };
  }

  /**
   * Per-account brake on AI-graded answers — the same cost concern as `AiCallThrottleGuard`, but
   * charged only for item types that can reach the AI, so a fast MCQ/Identification session (no AI
   * call) is never blocked by it. Charges one unit per AI call the answer is about to make
   * (`validFreeTextPartCount` — N for an N-subquestion Description/Critical Thinking answer with N
   * parts clearing the floor, fewer if some don't), so the tokens-left bar (`getAiGradingBudget`)
   * reflects real AI spend, not just response count. Stops at the first blocked increment rather
   * than always spending the full `uses` count. Never throws on a Redis outage
   * (`RedisRateLimiterService`).
   */
  private async chargeAiGradingBudget(userId: string, uses: number): Promise<void> {
    if (this.appConfig.isTest) return;
    for (let i = 0; i < uses; i++) {
      const { isBlocked, timeToBlockExpire } = await this.rateLimiter.checkAndIncrement(
        'ai-grading',
        userId,
        AI_GRADING_WINDOW_MS,
        AI_GRADING_LIMIT,
        AI_GRADING_WINDOW_MS,
      );
      if (isBlocked) {
        throw new ThrottlerException(
          `Too many AI-graded answers — try again in ${timeToBlockExpire} seconds`,
        );
      }
    }
  }

  /**
   * @description The Study Plan page (`GET /student/study-plan/overview`) — the AI-Guided Study
   * Roadmap. This module supplies the student's goal level and days-to-exam; `roadmap/` owns the
   * ranking.
   */
  async getStudyPlanOverview(userId: string): Promise<StudyPlanOverview> {
    const user = await this.authService.findSafeUserById(userId);
    const effectiveTargetExamDate = user.targetExamDate ?? user.customTargetExamDate;
    const now = new Date();
    const countdown = toExamCountdown(effectiveTargetExamDate, user.goalCompetencyLevel, now);
    const plan = await this.roadmapService.buildStudyPlan(userId, {
      goalCompetencyLevel: user.goalCompetencyLevel,
      studyDaysUntilExam: studyDaysUntilExam(now, effectiveTargetExamDate, user.studyDays),
      examHasPassed: countdown.examHasPassed,
    });
    return {
      ...plan,
      studyPlanPreferences: {
        studyDays: user.studyDays,
        sessionLengthMinutes: user.sessionLengthMinutes,
        targetExamDate: effectiveTargetExamDate ? toIsoDateOnly(effectiveTargetExamDate) : null,
      },
    };
  }

  /**
   * @description Progress page's Mock Exam history and "Biggest gain" slot — always the real
   * mastery-gain topic from `mockExamService.getHistory` (or `null` when no topic's mastery
   * actually improved since the last attempt), never a roadmap fallback.
   */
  async getMockExamHistory(userId: string): Promise<MockExamHistoryOverview> {
    return this.mockExamService.getHistory(userId);
  }

  /**
   * @description Persists the "My plan" card's edit (Standards: My plan, v4.1) — study days,
   * session length, and (same column `updateExamGoal` writes) the exam date. Every field is
   * independently optional, same "omitted means untouched" convention as `updateExamGoal`.
   * `studyDays` needs at least one `true` entry (the prototype's own day-picker guard: you can't
   * turn off the last remaining study day) — checked here since it's a cross-field rule the DTO's
   * per-property decorators can't express.
   */
  async updateStudyPlan(
    userId: string,
    dto: { studyDays?: boolean[]; sessionLengthMinutes?: number; targetExamDate?: string | null },
  ): Promise<void> {
    if (dto.studyDays && !dto.studyDays.some(Boolean)) {
      throw new BadRequestException('Pick at least one study day');
    }

    const data: {
      studyDays?: boolean[];
      sessionLengthMinutes?: number;
      targetExamDate?: Date | null;
    } = {};
    if (dto.studyDays !== undefined) data.studyDays = dto.studyDays;
    if (dto.sessionLengthMinutes !== undefined) {
      data.sessionLengthMinutes = dto.sessionLengthMinutes;
    }
    if (dto.targetExamDate !== undefined) {
      data.targetExamDate =
        dto.targetExamDate === null ? null : this.parseTargetExamDate(dto.targetExamDate);
    }

    await this.authService.updateStudentStudyPlan(userId, data);
  }

  /**
   * @description The student's pre-assessment: their saved result if they've taken it, else this
   * student's shuffled questions (answer keys removed; may throw 503 in production while items
   * are unreviewed).
   */
  async getPreAssessment(userId: string): Promise<PreAssessmentView> {
    const stored = await this.progressSyncService.getPreAssessmentResult(userId);
    if (stored) return { status: 'completed', result: toPreAssessmentResult(stored) };
    return { status: 'not-started', ...this.preAssessmentService.getStudentView(userId) };
  }

  /**
   * @description The student's pre-assessment score plus every question with their answer, the
   * answer key and explanation, for the review screen. 404 until they've taken it.
   */
  async getPreAssessmentReview(userId: string): Promise<PreAssessmentReview> {
    const [stored, responses] = await Promise.all([
      this.progressSyncService.getPreAssessmentResult(userId),
      this.progressSyncService.getPreAssessmentResponses(userId),
    ]);
    if (!stored || !responses) {
      throw new NotFoundException("You haven't taken the pre-assessment yet.");
    }
    return {
      result: toPreAssessmentResult(stored),
      questions: this.preAssessmentService.buildReview(userId, stored.version, responses),
    };
  }

  /**
   * @description Grades a pre-assessment submission and stores it, seeding the student's starting
   * mastery (SRS UC-2.1). 409 if the questions changed or it was already taken.
   */
  async submitPreAssessment(
    userId: string,
    request: SubmitPreAssessmentRequest,
  ): Promise<PreAssessmentResult> {
    const graded = this.preAssessmentService.grade(request.version, request.responses);
    const stored = await this.progressSyncService.recordPreAssessmentResult({ userId, ...graded });
    return toPreAssessmentResult(stored);
  }

  /** @description Account Settings' "Report a problem" (S14) — store-only, see
   *  `SupportService`'s doc comment. */
  submitProblemReport(userId: string, payload: ReportProblemPayload): Promise<void> {
    return this.supportService.submitProblemReport(userId, payload);
  }

  /**
   * @description Assembles the Student profile overview: `identity` is now fully real
   * (`firstName`/`lastName` — docs/TO-RESOLVE.md #14 — and `email`, all from
   * `AuthService.findSafeUserById`); `university` is resolved from `User.schoolId` via
   * `SchoolService.getSchoolById` (`null` until a school is set/approved), `region` is the raw
   * `User.region` code. `program` stays `null` — no backing column exists. `stats` is sourced from
   * the same call plus
   * `ProgressSyncService.getStudyActivitySummary` (streak/session count). `examGoal` exposes the
   * raw `targetExamDate`/`goalCompetencyLevel` pick so the Profile page's Exam Goal editor can pre-select
   * the matching option — distinct from the Dashboard's derived `countdown`.
   */
  async getProfileOverview(userId: string): Promise<StudentProfileOverview> {
    const [user, activity, hasPassword] = await Promise.all([
      this.authService.findSafeUserById(userId),
      this.progressSyncService.getStudyActivitySummary(userId),
      this.authService.hasPassword(userId),
    ]);
    const school = user.schoolId ? await this.schoolService.getSchoolById(user.schoolId) : null;

    return {
      hasPassword,
      identity: { firstName: user.firstName, lastName: user.lastName, email: user.email },
      program: null,
      university: school?.name ?? null,
      region: user.region,
      stats: {
        studyStreakDays: activity.currentStreakDays,
        sessionCount: activity.completedSessionCount,
        memberSinceLabel: formatMemberSinceLabel(user.createdAt),
      },
      examGoal: {
        targetExamDate: user.targetExamDate
          ? toIsoDateOnly(user.targetExamDate)
          : user.customTargetExamDate
            ? toIsoDateOnly(user.customTargetExamDate)
            : null,
        goalCompetencyLevel: user.goalCompetencyLevel,
      },
    };
  }

  /**
   * @description The Library's whole published question bank, syllabus-ordered, with this
   * student's share of questions answered and per-item last result overlaid — see
   * `library-overview.util.ts` for the Topic-as-"Subtopic" mapping this builds on.
   */
  async getLibraryOverview(userId: string): Promise<LibraryOverview> {
    const [topics, masteryEstimates, lastResultByItem] = await Promise.all([
      this.contentBankService.listLibraryTopics(),
      this.progressSyncService.getMasteryEstimates(userId),
      this.progressSyncService.getLatestResultByItem(userId),
    ]);

    return buildLibraryOverview(topics, libraryPercentByTopic(masteryEstimates), lastResultByItem);
  }

  /**
   * @description One page of a single Topic's question list — what an expanded Subtopic card
   * fetches instead of relying on `getLibraryOverview` having already loaded every item for every
   * Topic. `lastResultByItem` is scoped to just this page's items, not the student's whole history.
   */
  async getLibraryTopicQuestions(
    userId: string,
    topicId: string,
    page: number,
    pageSize: number,
  ): Promise<LibraryTopicQuestionsPage> {
    const { topicCode, items, total } = await this.contentBankService.listTopicQuestions(
      topicId,
      page,
      pageSize,
    );
    const lastResultByItem = await this.progressSyncService.getLatestResultByItems(
      userId,
      items.map((item) => item.id),
    );
    return buildLibraryTopicQuestionsPage(
      topicCode,
      page,
      pageSize,
      items,
      total,
      lastResultByItem,
    );
  }

  /**
   * @description Guards the Results/review endpoints. Study Area/Zen/Targeted sessions are always
   * reviewable. A Mock Exam is reviewable only after it is submitted — design rule 5: no answer
   * key, explanations or correctness before the final submission. Returns the narrowed mode.
   */
  private assertReviewable(summary: {
    mode: SessionMode;
    status: SessionStatus;
    simulationExamId?: string;
    check?: 'each' | 'end';
  }): 'ZEN' | 'TARGETED' | 'MOCK_EXAM' {
    // A Simulation Exam with `check: 'end'` shows no scores, keys or explanations until it ends.
    if (
      summary.status === SessionStatus.IN_PROGRESS &&
      summary.simulationExamId &&
      summary.check === 'end'
    ) {
      throw new ForbiddenException('Results are available after you submit this exam');
    }
    if (summary.mode === SessionMode.MOCK_EXAM) {
      if (summary.status !== SessionStatus.SUBMITTED) {
        throw new BadRequestException('Submit the Mock Exam before reviewing its answers');
      }
      return 'MOCK_EXAM';
    }
    if (summary.mode !== SessionMode.ZEN && summary.mode !== SessionMode.TARGETED) {
      throw new BadRequestException('This session type has its own results page');
    }
    return summary.mode;
  }

  /**
   * @description The Results page for a completed Study Area/Zen/Targeted session (Standards
   * §6.18), and the answer review for a submitted Mock Exam (whose score summary stays on its own
   * result page). Rejects a mode or state this page doesn't cover.
   */
  async getSessionResults(userId: string, sessionId: string): Promise<SessionResult> {
    const summary = await this.progressSyncService.getPracticeSessionSummary(userId, sessionId);
    const mode = this.assertReviewable(summary);

    // A Mock Exam doesn't move mastery per session the way Zen/Targeted do (its scoring lives on
    // its own result page), so its review skips the mastery-change card's data.
    const [responses, domainDeltas, topicDeltas] = await Promise.all([
      this.progressSyncService.getSessionResponseDetails(userId, sessionId),
      mode === 'MOCK_EXAM'
        ? Promise.resolve([])
        : this.progressSyncService.getSessionDomainDeltas(userId, sessionId),
      mode === 'TARGETED'
        ? this.progressSyncService.getSessionTopicDeltas(userId, sessionId)
        : Promise.resolve(null),
    ]);

    return buildSessionResult({
      id: summary.id,
      mode,
      sessionNumber: summary.sessionNumber,
      practicalOnly: summary.practicalOnly,
      simulation: summary.simulationExamId !== undefined,
      paperTotalPoints: summary.paperTotalPoints,
      responses,
      domainDeltas,
      topicDeltas,
    });
  }

  /**
   * @description The Results page's read-only question view (Standards §6.18) — one question
   * from a completed Study Area/Zen/Targeted session, in the exact shape a *live* session already
   * works with (`StudentPracticeItem`/`PracticeResponseResult`), so the client re-reveals it with
   * the same `toPracticeQuestion`/`applyGradedResult` functions the live templates use.
   * `index` is 1-based, matching `SessionResultItem.index`'s answer-order position.
   */
  async getSessionResultItemDetail(
    userId: string,
    sessionId: string,
    index: number,
  ): Promise<SessionResultItemDetail> {
    const summary = await this.progressSyncService.getPracticeSessionSummary(userId, sessionId);
    this.assertReviewable(summary);

    const responses = await this.progressSyncService.getSessionResponseDetails(userId, sessionId);
    const response = responses[index - 1];
    if (!response) throw new NotFoundException('Question not found in this session');

    const [item] = await this.contentBankService.getStudentItems([response.questionId]);
    if (!item) throw new NotFoundException('Practice item not found');

    // A Simulation Exam's question is shown at the paper points its response was scored against.
    const shown = summary.simulationExamId
      ? withPaperSlot(
          withPaperPoints(item, response.maxPoints ?? undefined),
          response.displayNumber === undefined
            ? undefined
            : { displayNumber: response.displayNumber, partNumber: response.partNumber ?? null },
        )
      : item;
    return buildSessionResultItemDetail(index, response, shown);
  }

  /** @description Records the student's Terms & Conditions acceptance on their account. */
  async acceptTerms(userId: string): Promise<void> {
    await this.authService.acceptTerms(userId);
  }

  /**
   * @description Persists the onboarding exam-date/goal-level pick (and any later edit). Both
   * fields are independently optional — a field left `undefined` in `dto` leaves the existing
   * value untouched; `targetExamDate: null` explicitly records "haven't decided yet".
   */
  async updateExamGoal(
    userId: string,
    dto: { targetExamDate?: string | null; goalCompetencyLevel?: number },
  ): Promise<void> {
    const data: { targetExamDate?: Date | null; goalCompetencyLevel?: number } = {};

    if (dto.targetExamDate !== undefined) {
      data.targetExamDate =
        dto.targetExamDate === null ? null : this.parseTargetExamDate(dto.targetExamDate);
    }
    if (dto.goalCompetencyLevel !== undefined) {
      data.goalCompetencyLevel = dto.goalCompetencyLevel;
    }

    await this.authService.updateStudentExamGoal(userId, data);
  }

  /** Rejects a date already in the past (per `STUDY_DAY_TIME_ZONE`'s calendar-day bucketing, same
   * convention the Study Streak uses) or implausibly far in the future — both indicate a client
   * bug rather than a real exam date. */
  private parseTargetExamDate(value: string): Date {
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
      throw new BadRequestException('targetExamDate must be a valid date');
    }

    if (toStudyDayKey(parsed) < toStudyDayKey(new Date())) {
      throw new BadRequestException('targetExamDate cannot be in the past');
    }

    const maxDate = new Date();
    maxDate.setUTCFullYear(maxDate.getUTCFullYear() + MAX_EXAM_DATE_YEARS_AHEAD);
    if (parsed.getTime() > maxDate.getTime()) {
      throw new BadRequestException(
        `targetExamDate cannot be more than ${MAX_EXAM_DATE_YEARS_AHEAD} years out`,
      );
    }

    return new Date(Date.UTC(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()));
  }

  /**
   * @description Student Home, from real data: the goal card tracks the latest Mock Exam's
   * projected score against the goal level's TOPCIT score floor; Today's Mission is the Study
   * Roadmap's top priority; Weekly Progress counts this study week's answers and accuracy; the
   * TOPCIT Profile is the Study Profile Radar's per-module view (current vs. baseline, against the
   * goal) — self-referential only (design rule #1).
   */
  async getDashboardOverview(userId: string): Promise<StudentDashboardOverview> {
    const user = await this.authService.findSafeUserById(userId);
    const now = new Date();
    const effectiveTargetExamDate = user.targetExamDate ?? user.customTargetExamDate;
    const countdown = toExamCountdown(effectiveTargetExamDate, user.goalCompetencyLevel, now);
    const daysUntilExam = daysUntilExamFrom(countdown);

    const [activity, plan, weekStats, aggregateScore, radar, benchmark, preAssessment] =
      await Promise.all([
        this.progressSyncService.getStudyActivitySummary(userId),
        this.roadmapService.buildStudyPlan(userId, {
          goalCompetencyLevel: user.goalCompetencyLevel,
          studyDaysUntilExam: studyDaysUntilExam(now, effectiveTargetExamDate, user.studyDays),
          examHasPassed: countdown.examHasPassed,
        }),
        this.progressSyncService.getAnswerStatsSince(userId, startOfStudyWeek(now)),
        this.mockExamService.getAggregateEstimatedScore(userId),
        this.progressInsightsService.getStudyProfileRadar(userId, user.goalCompetencyLevel),
        this.mockExamService.getBenchmark(userId),
        this.progressSyncService.getPreAssessmentResult(userId),
      ]);

    const currentPoints = aggregateScore.currentPoints;
    // Pre-Mock-Exam, there's no real score to bucket into a level yet — default the level-progress
    // math to the bottom (0) rather than guessing from practice; the headline itself shows `--`
    // separately via `currentPoints` staying `null`.
    const currentLevel = topcitLevelForScore(currentPoints ?? 0);
    const nextFloor = TOPCIT_LEVEL_SCORE_FLOORS[currentLevel] ?? null;
    const goalFloor =
      user.goalCompetencyLevel !== null
        ? (TOPCIT_LEVEL_SCORE_FLOORS[user.goalCompetencyLevel - 1] ?? 0)
        : 0;
    const priority = plan.priority;

    // "Up next" freezes to the very first topic the roadmap ever suggested for this student —
    // diagnostic-takers and skippers alike — captured lazily the first time this ever loads,
    // rather than re-picked as mastery changes afterward (unlike `priority`, which re-ranks live).
    // Once the exam date has passed there's nothing left to recommend at all, so this frozen pick
    // is suppressed too — otherwise it would keep resurfacing a topic the roadmap itself has
    // already stopped suggesting.
    let firstSuggestedTopicId = user.firstSuggestedTopicId ?? null;
    if (firstSuggestedTopicId === null && priority.topicId !== null) {
      await this.authService.setFirstSuggestedTopicIfUnset(userId, priority.topicId);
      firstSuggestedTopicId = priority.topicId;
    }
    const frozenTopic =
      firstSuggestedTopicId !== null && !countdown.examHasPassed
        ? plan.topics.find((topic) => topic.id === firstSuggestedTopicId)
        : undefined;
    // No frozen topic resolvable (nothing ever captured yet, or it's no longer a valid syllabus
    // topic) — fall back to the live top-priority pick rather than showing nothing.
    const topMission: StudentDashboardOverview['missions'][number] = frozenTopic
      ? {
          topicId: frozenTopic.id,
          domainCode: frozenTopic.moduleCode,
          moduleLabel: `${frozenTopic.moduleCode} · ${MODULE_LABELS[frozenTopic.moduleCode]}`,
          isPriority: frozenTopic.status === 'priority',
          description: frozenTopic.name,
          reasonText: 'Your first recommended topic, right after your pre-assessment.',
          competencyPercent: frozenTopic.competencyPercent,
          activityCount: MISSION_ITEM_COUNT,
          estimatedMinutes: MISSION_MINUTES,
        }
      : {
          topicId: priority.topicId,
          domainCode: priority.domainCode,
          moduleLabel: priority.moduleLabel,
          isPriority: priority.topicName !== null,
          description: priority.topicName,
          reasonText: priority.reasonText,
          competencyPercent: priority.competencyPercent,
          activityCount: priority.topicName ? MISSION_ITEM_COUNT : 0,
          estimatedMinutes: priority.topicName ? MISSION_MINUTES : 0,
        };

    // The "Up next" carousel's next 1-2 slides: the roadmap's other priority topics, in ranked
    // order, excluding whichever topic the carousel's first slide already covers (the frozen
    // first-ever pick, or the live top priority). Capped at 3 slides total.
    const upcomingMissions = plan.topics
      .filter((topic) => topic.status === 'priority' && topic.id !== topMission.topicId)
      .slice(0, UP_NEXT_CAROUSEL_SIZE - 1)
      .map((topic) => ({
        topicId: topic.id,
        domainCode: topic.moduleCode,
        moduleLabel: `${topic.moduleCode} · ${MODULE_LABELS[topic.moduleCode]}`,
        isPriority: true,
        description: topic.name,
        reasonText: 'Next up on your Study Roadmap.',
        competencyPercent: topic.competencyPercent,
        activityCount: MISSION_ITEM_COUNT,
        estimatedMinutes: MISSION_MINUTES,
      }));

    const missions: StudentDashboardOverview['missions'] =
      topMission.topicId !== null ? [topMission, ...upcomingMissions] : [];

    return {
      daysUntilExam,
      goal: {
        levelLabel: topcitGoalLevelLabel(user.goalCompetencyLevel),
        currentPoints,
        targetPoints: goalFloor,
        pointsToNextLevel: nextFloor === null ? 0 : Math.max(0, nextFloor - (currentPoints ?? 0)),
        scoreChangePoints: aggregateScore.scoreChangePoints,
        scoreChangeSinceLabel: aggregateScore.scoreChangeSinceLabel,
        masteryProgress: toMasteryProgress(radar),
        roughPracticeProgress: aggregateScore.roughPracticeProgress,
      },
      missions,
      hasTakenPreAssessment: preAssessment !== null,
      studyPlanConfigured: user.studyPlanConfiguredAt !== null,
      weeklyProgress: toWeeklyProgress(activity, weekStats, plan.todayQueue),
      countdown,
      streak: toDashboardStreak(activity),
      competencyProfile: toCompetencyProfile(radar),
      benchmark,
    };
  }
}

/**
 * Strips every pass/fail signal from a full execution result, leaving only compile status and raw
 * stdout/stderr per case. This is the design-rule-#5 boundary for the Mock Exam "Run" action —
 * see `MockExamRunResult`.
 */
function redactRunResultForMockExam(result: CodeExecutionResult): MockExamRunResult {
  return {
    ran: result.verdict === 'passed' || result.verdict === 'failed',
    queued: result.verdict === 'queued',
    compileOutput: result.verdict === 'compilation-error' ? result.compileOutput : null,
    cases: result.testCaseResults.map((testCase) => ({
      name: testCase.name,
      stdout: testCase.stdout,
      stderr: testCase.stderr,
      timeSeconds: testCase.timeSeconds,
    })),
  };
}

function toPreAssessmentResult(stored: StoredPreAssessmentResult): PreAssessmentResult {
  return {
    version: stored.version,
    form: stored.form,
    domains: stored.domains,
    totalEarned: stored.totalEarned,
    totalPossible: stored.totalPossible,
    submittedAt: stored.submittedAt.toISOString(),
  };
}

function toTopicMasteryEstimate(topic: TopicMasteryResult): TopicMasteryEstimate {
  return {
    topicId: topic.topicId,
    topicName: topic.topicName,
    domainCode: topic.domainCode,
    estimate: topic.estimate,
    observationCount: topic.observationCount,
  };
}

function toDashboardStreak(activity: StudyActivitySummary): StudentDashboardOverview['streak'] {
  return {
    currentStreakDays: activity.currentStreakDays,
    activeDaysThisWeek: activity.activeDaysThisWeek,
    heatmap: activity.heatmap,
    hasData: activity.hasData,
  };
}

/** Derives the Weekly Progress card from the same activity summary the Study Streak card uses,
 * so the two never disagree about which days were active. `heatmap`'s last row is the current
 * week (Monday-first, per `StudentDashboardStreak.heatmap`'s own doc comment). `questionsPracticed`/
 * `accuracyPercent` count this study week's answers in every mode; accuracy covers graded answers
 * only (`null` before the first). */
function toWeeklyProgress(
  activity: StudyActivitySummary,
  weekStats: AnswerStats,
  todayQueue: StudyPlanOverview['todayQueue'],
): StudentDashboardOverview['weeklyProgress'] {
  const currentWeek = activity.heatmap[activity.heatmap.length - 1] ?? [];

  return {
    daysStudied: activity.activeDaysThisWeek,
    totalDaysInWeek: 7,
    questionsPracticed: weekStats.answered,
    accuracyPercent:
      weekStats.graded > 0 ? Math.round((weekStats.correct / weekStats.graded) * 100) : null,
    days: ['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((label, index) => ({
      label,
      active: (currentWeek[index] ?? 0) > 0,
    })),
    todayLessonsDone: todayQueue.filter((lesson) => lesson.completed).length,
    todayLessonsPlanned: todayQueue.length,
  };
}

/** e.g. "Sep 2026". UTC, to match `createdAt`'s `@db.Timestamptz(3)` storage — a local-time
 * getter here would shift the label relative to the stored instant right at a month boundary
 * (the same category of bug fixed in `AuthService.getMonthlyRegistrationCounts`, per
 * docs/TO-RESOLVE.md #21). */
function formatMemberSinceLabel(createdAt: Date): string {
  return createdAt.toLocaleString('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
}

/** `targetExamDate` is `@db.Date` — Prisma returns it as a UTC-midnight `Date` with no time-of-day
 * component, so a plain `toISOString().slice(0, 10)` recovers the calendar date exactly as stored.
 * Deliberately not `toStudyDayKey` (progress-sync/study-day.util.ts) — that applies
 * `STUDY_DAY_TIME_ZONE` bucketing to a *timestamp*, which would shift an already-bare calendar
 * date by a day near the Asia/Manila boundary. */
function toIsoDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

const MODULE_LABELS: Record<TopcitModuleCode, string> = {
  M1: 'Software Dev',
  M2: 'Data Management',
  M3: 'Systems & Security',
  M4: 'IT Business',
};

/**
 * Goal tab's mastery-progress bar: the student's mastery across M1–M4 against the goal level's
 * required mastery, both straight from the same radar the TOPCIT Profile card uses so the two
 * never disagree. Weighted by each subject's official TOPCIT point share (`MOCK_EXAM_SUBJECTS` —
 * the same 365/265/235/135 split the Mock Exam itself scores against), not a plain average — a
 * subject with no current estimate counts as 0 of its own weight rather than being excluded, so
 * practicing only one subject can't make the bar read as if the whole syllabus were covered.
 * `percent` is truthfully 0 — not omitted — until at least one module has a current mastery (the
 * weighted sum is naturally 0 in that case); `targetPercent` (the goal level's requirement) is
 * always known, so the bar and its labels still render in that empty state instead of
 * disappearing.
 */
function toMasteryProgress(
  radar: StudyProfileRadar,
): StudentDashboardOverview['goal']['masteryProgress'] {
  const totalWeight = MOCK_EXAM_SUBJECTS.reduce((sum, subject) => sum + subject.points, 0);
  const weightedSum = radar.axes.reduce((sum, axis) => {
    const weight = MOCK_EXAM_SUBJECTS.find((subject) => subject.code === axis.code)?.points ?? 0;
    return sum + weight * (axis.current ?? 0);
  }, 0);
  return { percent: Math.round(weightedSum / totalWeight), targetPercent: radar.targetPercent };
}

/**
 * The TOPCIT Profile card, built from the Study Profile Radar so the dashboard and the Progress
 * page always show the same numbers: each module's current mastery and its baseline, plus the
 * goal. With two or more modules practiced, the lowest is the `focus` and the highest the `best` —
 * compared only with the student's own modules.
 */
function toCompetencyProfile(
  radar: StudyProfileRadar,
): StudentDashboardOverview['competencyProfile'] {
  const ranked = radar.axes
    .filter((axis) => axis.current !== null)
    .sort((a, b) => a.current! - b.current!);
  const focus = ranked.length >= 2 ? ranked[0]?.code : undefined;
  const best = ranked.length >= 2 ? ranked[ranked.length - 1]?.code : undefined;
  const labelOf = (code: TopcitModuleCode | undefined): string | null =>
    code ? `${code} — ${MODULE_LABELS[code]}` : null;

  return {
    modules: radar.axes.map((axis) => ({
      code: axis.code,
      label: MODULE_LABELS[axis.code],
      percent: axis.current,
      baselinePercent: axis.baseline,
      status: axis.code === focus ? 'focus' : axis.code === best ? 'best' : 'none',
    })),
    targetPercent: radar.targetPercent,
    focusModuleLabel: labelOf(focus),
    strongestModuleLabel: labelOf(best),
  };
}

/** "Today"/"Yesterday" relative to the current Asia/Manila calendar day, else a short one-line
 *  date (e.g. "Oct 25") — the time renders on its own line below, so the year is dropped to keep
 *  this to a single line in the timeline's narrow date column. */
function recentSessionDateLabel(completedAt: Date, now: Date): string {
  const completedDayKey = toStudyDayKey(completedAt);
  if (completedDayKey === toStudyDayKey(now)) return 'Today';
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  if (completedDayKey === toStudyDayKey(yesterday)) return 'Yesterday';
  return SESSION_DATE_FORMATTER.format(completedAt);
}

/** One Recent Sessions row: Mock Exams show their projected score's share of 1000 and link to the
 *  result; Zen shows earned/possible points; Targeted shows graded accuracy (`null` when nothing
 *  was graded, for either). */
function toRecentSession(session: RecentSessionInfo): PracticeRecentSession {
  const dateLabel = recentSessionDateLabel(session.completedAt, new Date());
  const timeLabel = SESSION_TIME_FORMATTER.format(session.completedAt);
  if (session.mode === SessionMode.MOCK_EXAM) {
    return {
      id: session.id,
      label: `Mock Exam #${session.sessionNumber}`,
      mode: 'Mock Exam',
      scoreLabel: session.projectedScore !== null ? `${session.projectedScore} / 1000` : '—',
      dateLabel,
      timeLabel,
      questionCount: session.answered,
      accuracyPercent:
        session.projectedScore !== null ? Math.round(session.projectedScore / 10) : null,
      href: `/practice/mock-exam/${session.id}/result`,
    };
  }
  const accuracyPercent =
    session.graded > 0 ? Math.round((session.correct / session.graded) * 100) : null;
  if (session.simulation) {
    const total = session.paperTotalPoints;
    return {
      id: session.id,
      label: `TOPCIT Simulation Exam #${session.sessionNumber}`,
      mode: 'TOPCIT Simulation Exam',
      // Raw points out of the paper total — never a TOPCIT level or readiness estimate.
      scoreLabel: total !== undefined ? `${session.points?.earned ?? 0} / ${total} pts` : '—',
      dateLabel,
      timeLabel,
      // Original numbers fully answered, not stored parts.
      questionCount: session.answeredNumberCount ?? session.answered,
      accuracyPercent:
        total && total > 0 ? Math.round(((session.points?.earned ?? 0) / total) * 100) : null,
      href: `/sessions/${session.id}/results`,
    };
  }
  const isPlayground = session.mode === SessionMode.TARGETED && session.practicalOnly;
  const modeLabel = isPlayground
    ? 'Practical Playground'
    : session.mode === SessionMode.TARGETED
      ? 'Practice'
      : 'Zen Mode';
  const scoreLabel =
    session.mode === SessionMode.ZEN
      ? session.points !== null
        ? `${session.points.earned} / ${session.points.possible} pts`
        : '—'
      : accuracyPercent !== null
        ? `${accuracyPercent}%`
        : '—';
  return {
    id: session.id,
    label: isPlayground
      ? `Practical Playground #${session.sessionNumber}`
      : session.mode === SessionMode.TARGETED
        ? targetedSessionLabel(session.targetedTopicNames)
        : `Zen Session #${session.sessionNumber}`,
    mode: modeLabel,
    scoreLabel,
    dateLabel,
    timeLabel,
    questionCount: session.answered,
    accuracyPercent,
    // Standards §6.18/the handoff README: Recent sessions open the same generic Results page a
    // just-finished session lands on — see apps/student/app/sessions/[id]/results/page.tsx.
    href: `/sessions/${session.id}/results`,
  };
}
