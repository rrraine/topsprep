import { Injectable, Logger } from '@nestjs/common';
import {
  MOCK_EXAM_SUBJECTS,
  type StudyPlanLesson,
  type StudyPlanModuleSummary,
  type StudyPlanOverview,
  type StudyPlanTopic,
  type StudyPlanWeeklyFocusSegment,
  type TopcitModuleCode,
} from '@topsprep/types';
import { AiGatewayService } from '../ai-gateway/index.js';
import { ContentBankService, type SyllabusTopicEntry } from '../content-bank/index.js';
import { ProgressSyncService } from '../progress-sync/index.js';
import { RedisService } from '../redis/index.js';
import {
  ESTIMATED_MINUTES_PER_TOPIC,
  rankRoadmapTopics,
  targetMasteryFor,
  type RankedRoadmapTopic,
} from './roadmap-ranking.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

/** The student-profile facts the ranking depends on — passed in by `student/`, which owns the
 *  user lookup, so this module never reads `users` directly. */
export interface RoadmapStudentContext {
  goalCompetencyLevel: number | null;
  /** Raw calendar days until the exam — only used to phrase the AI reason text
   *  (`writeRoadmapReason`'s `daysUntilExam`), never for pacing (see `studyDaysUntilExam`). */
  daysUntilExam: number | null;
  /** Remaining study days before the exam, respecting the student's own `studyDays` preference
   *  (see `student/study-days-remaining.util.ts`) — what the roadmap actually paces its daily
   *  topic count against (`rankRoadmapTopics`'s `pacing.studyDaysUntilExam`). */
  studyDaysUntilExam: number | null;
  /** `true` once the student's exam date has fully elapsed — the roadmap stops recommending new
   *  priority topics once this is set (see `rankRoadmapTopics`'s `pacing.examHasPassed`).
   *  Callers with no exam-date context of their own (e.g. the Admin profile view) pass `false`
   *  to keep showing the full ranking regardless. */
  examHasPassed: boolean;
}

const TOPCIT_MODULE_CODES: ReadonlySet<string> = new Set(['M1', 'M2', 'M3', 'M4']);

// AI reason text is cached per (student, topic, 5-point estimate bucket): it's regenerated only once
// the estimate has really moved, not on every page load. v1 prefix so a prompt change can retire
// every old line at once.
const REASON_CACHE_PREFIX = 'roadmap-reason:v1';
const REASON_CACHE_TTL_SECONDS = 24 * 60 * 60;
const REASON_LOCK_TTL_SECONDS = 60;
const REASON_BUCKET_PERCENT = 5;

function isTopcitModuleCode(code: string): code is TopcitModuleCode {
  return TOPCIT_MODULE_CODES.has(code);
}

/** The seeded Area names carry their own code ("M1 Software Development") — drop it wherever the
 *  code is already shown alongside, so a label never reads "M1 · M1 Software Development". */
function areaTitle(topic: SyllabusTopicEntry): string {
  const prefix = `${topic.areaCode} `;
  return topic.areaName.startsWith(prefix) ? topic.areaName.slice(prefix.length) : topic.areaName;
}

function toPercent(estimate: number): number {
  return Math.round(estimate * 100);
}

/**
 * @description The AI-Guided Study Roadmap (SRS UC-4.1). Ranking is deterministic
 * (`rankRoadmapTopics`: weakest-first against the student's own goal, re-ranked every time
 * Progress Sync updates an estimate); the AI only phrases *why* the top topic was chosen.
 *
 * The AI line never sits on the request path — `GET /student/study-plan/overview` must meet the
 * ≤500ms p95 target, and an AI call can take seconds. A cache miss returns the deterministic
 * template line immediately and generates the AI line in the background for the next load.
 */
@Injectable()
export class RoadmapService {
  private readonly logger = new Logger(RoadmapService.name);

  constructor(
    private readonly contentBank: ContentBankService,
    private readonly progressSync: ProgressSyncService,
    private readonly aiGateway: AiGatewayService,
    private readonly redis: RedisService,
  ) {}

  getModuleStatus(): ModuleStatus {
    return { module: 'roadmap', ready: true };
  }

  async buildStudyPlan(
    userId: string,
    student: RoadmapStudentContext,
  ): Promise<Omit<StudyPlanOverview, 'studyPlanPreferences'>> {
    const [topics, estimates, answeredByTopicId, totals] = await Promise.all([
      this.contentBank.listSyllabusTopicsInOrder(),
      this.progressSync.getMasteryEstimates(userId),
      this.progressSync.getAnsweredItemCountsByTopic(userId),
      this.contentBank.getContentBankTotals(),
    ]);

    // Only topics under a real TOPCIT module (M1–M4) can render in the Study Plan's module-keyed UI.
    const syllabusTopics = topics.filter((topic) => isTopcitModuleCode(topic.areaCode));
    const masteryByTopicId = new Map(estimates.map((row) => [row.topicId, row]));
    const ranked = rankRoadmapTopics(
      syllabusTopics,
      masteryByTopicId,
      student.goalCompetencyLevel,
      {
        studyDaysUntilExam: student.studyDaysUntilExam,
        examHasPassed: student.examHasPassed,
      },
    );
    const priorities = ranked.filter((entry) => entry.status === 'priority');
    const top = priorities[0];

    const completedToday = await this.progressSync.getTopicsCompletedToday(
      userId,
      priorities.map((entry) => entry.topic.id),
      new Date(),
    );

    return {
      priority: {
        topicId: top?.topic.id ?? null,
        topicName: top?.topic.name ?? null,
        moduleLabel: top ? `${top.topic.areaCode} · ${areaTitle(top.topic)}` : null,
        domainCode: top ? (top.topic.areaCode as TopcitModuleCode) : null,
        competencyPercent: top && top.estimate !== null ? toPercent(top.estimate) : null,
        reasonText: top ? await this.reasonFor(userId, top, student) : null,
        recommendedTopicCount: priorities.length,
        estimatedMinutes: priorities.length * ESTIMATED_MINUTES_PER_TOPIC,
      },
      moduleSummaries: this.summarizeModules(syllabusTopics, answeredByTopicId),
      topics: ranked.map(toStudyPlanTopic),
      totalQuestions: totals.totalItems,
      totalPoints: totals.totalPoints,
      todayQueue: priorities.map((entry) =>
        toStudyPlanLesson(entry, completedToday, student.goalCompetencyLevel),
      ),
      // Zero, not the usual floor of 1, once the exam date has passed — there's no "before the
      // exam" left to schedule future days' projected lessons into (see `study-plan page.tsx`'s
      // `planGroups`, which walks this count forward day by day).
      weekdayLessonCount: student.examHasPassed ? 0 : Math.max(1, priorities.length),
      weeklyFocus: weeklyFocusSegments(priorities),
    };
  }

  private summarizeModules(
    topics: SyllabusTopicEntry[],
    answeredByTopicId: Map<string, number>,
  ): StudyPlanModuleSummary[] {
    const byCode = new Map<TopcitModuleCode, StudyPlanModuleSummary>();
    for (const topic of topics) {
      if (!isTopcitModuleCode(topic.areaCode)) continue;
      const summary = byCode.get(topic.areaCode) ?? {
        code: topic.areaCode,
        name: areaTitle(topic),
        questionsCompleted: 0,
        questionsTotal: 0,
      };
      summary.questionsTotal += topic.itemCount;
      summary.questionsCompleted += answeredByTopicId.get(topic.id) ?? 0;
      byCode.set(topic.areaCode, summary);
    }
    return [...byCode.values()];
  }

  /**
   * The top priority's reason line: the cached AI line if there is one, otherwise the template —
   * kicking off background generation of the AI line. Never throws; Redis or AI trouble just means
   * the template line.
   */
  private async reasonFor(
    userId: string,
    entry: RankedRoadmapTopic<SyllabusTopicEntry>,
    student: RoadmapStudentContext,
  ): Promise<string> {
    const template = templateReason(entry, student.goalCompetencyLevel);
    const bucket =
      entry.estimate === null
        ? 'new'
        : String(Math.floor(toPercent(entry.estimate) / REASON_BUCKET_PERCENT));
    const cacheKey = `${REASON_CACHE_PREFIX}:${userId}:${entry.topic.id}:${student.goalCompetencyLevel ?? 0}:${bucket}`;

    try {
      const cached = await this.redis.get(cacheKey);
      if (cached) return cached;
      void this.generateReason(cacheKey, entry, student);
    } catch (error) {
      this.logger.warn(`Roadmap reason cache unavailable: ${(error as Error).message}`);
    }
    return template;
  }

  private async generateReason(
    cacheKey: string,
    entry: RankedRoadmapTopic<SyllabusTopicEntry>,
    student: RoadmapStudentContext,
  ): Promise<void> {
    try {
      // One generation per key at a time — a burst of page loads must not fan out into a burst of
      // billed AI calls for the same line.
      const lockHeld = await this.redis.setAndGetPrevious(
        `${cacheKey}:lock`,
        '1',
        REASON_LOCK_TTL_SECONDS,
      );
      if (lockHeld) return;

      const reason = await this.aiGateway.writeRoadmapReason({
        topicName: entry.topic.name,
        areaName: areaTitle(entry.topic),
        estimatePercent: entry.estimate === null ? 0 : toPercent(entry.estimate),
        targetPercent: toPercent(targetMasteryFor(student.goalCompetencyLevel)),
        observationCount: entry.observationCount,
        daysUntilExam: student.daysUntilExam,
      });
      if (reason) await this.redis.setWithTtl(cacheKey, reason, REASON_CACHE_TTL_SECONDS);
    } catch (error) {
      this.logger.warn(`Roadmap reason generation failed: ${(error as Error).message}`);
    }
  }
}

/** The deterministic reason line — always available, and what the AI line replaces once cached. */
export function templateReason(
  entry: RankedRoadmapTopic<SyllabusTopicEntry>,
  goalCompetencyLevel: number | null,
): string {
  if (entry.estimate === null) {
    return "Recommended because you haven't practiced this topic yet — a few items will show where you stand.";
  }
  const target = toPercent(targetMasteryFor(goalCompetencyLevel));
  return `Recommended because your estimated mastery here is ${toPercent(entry.estimate)}%, below the ${target}% your goal calls for.`;
}

function toStudyPlanTopic(entry: RankedRoadmapTopic<SyllabusTopicEntry>): StudyPlanTopic {
  return {
    id: entry.topic.id,
    name: entry.topic.name,
    // Callers pass only M1–M4 topics (see `buildStudyPlan`).
    moduleCode: entry.topic.areaCode as TopcitModuleCode,
    status: entry.status,
    competencyPercent: entry.estimate === null ? null : toPercent(entry.estimate),
  };
}

/** One priority topic reshaped into the Day panel's lesson row. */
function toStudyPlanLesson(
  entry: RankedRoadmapTopic<SyllabusTopicEntry>,
  completedToday: Set<string>,
  goalCompetencyLevel: number | null,
): StudyPlanLesson {
  return {
    id: entry.topic.id,
    // Callers pass only M1–M4 topics (see `buildStudyPlan`).
    domainCode: entry.topic.areaCode as TopcitModuleCode,
    category: entry.topic.subsectionName,
    title: entry.topic.name,
    whyText: templateReason(entry, goalCompetencyLevel),
    completed: completedToday.has(entry.topic.id),
    topicId: entry.topic.id,
  };
}

/** Planned minutes per domain for "this week's focus" — weighted to the domains currently
 *  holding a priority topic. A domain with none shows 0, not a fabricated minimum. */
function weeklyFocusSegments(
  priorities: RankedRoadmapTopic<SyllabusTopicEntry>[],
): StudyPlanWeeklyFocusSegment[] {
  const minutesByDomain = new Map<TopcitModuleCode, number>();
  for (const entry of priorities) {
    const code = entry.topic.areaCode as TopcitModuleCode;
    minutesByDomain.set(code, (minutesByDomain.get(code) ?? 0) + ESTIMATED_MINUTES_PER_TOPIC);
  }
  return MOCK_EXAM_SUBJECTS.map((subject) => ({
    code: subject.code,
    label: subject.name,
    minutes: minutesByDomain.get(subject.code) ?? 0,
  }));
}
