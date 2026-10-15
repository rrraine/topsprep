import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ItemOrigin, ItemType, ReviewStatus, type Prisma } from '@topsprep/db';
import {
  CODING_TEST_CASE_COUNT,
  DESCRIPTION_POINTS,
  MAX_CODING_TOTAL_SCORE,
  MAX_REFERENCE_DIAGRAM_CHARS,
  MCQ_POINTS,
  MIN_CODING_TOTAL_SCORE,
  SHORT_ANSWER_POINTS,
  type StudentPracticeItem,
  type ContentBankDifficulty,
  type ContentBankItem,
  type ContentBankItemType,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type PerformanceContentData,
  type PerformanceSubtype,
  type ShortAnswerContentData,
  type SyllabusTaxonomyArea,
} from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import type { GradableItem } from './grading/grading.service.js';
import {
  maxPointsFor,
  readGradableContent,
  toStudentItemContent,
} from './grading/item-content.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

/** SRS: the Diagnostic Placement Assessment is 15-25 MCQ items. */
const DIAGNOSTIC_ITEM_TARGET = 20;

/** Fisher-Yates, in place on a copy — never mutates the input array. */
function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

/**
 * @description Picks up to `targetCount` item ids spread across as many topics as possible —
 * shuffled, round-robin one id per topic per pass — rather than a straight `take` that would bias
 * toward whichever topic happens to have the most items. Returns fewer than `targetCount` if
 * fewer items exist in total; callers must handle a short result.
 */
export function sampleAcrossTopics(
  rows: { id: string; topicId: string }[],
  targetCount: number,
): string[] {
  const byTopic = new Map<string, string[]>();
  for (const row of rows) {
    const bucket = byTopic.get(row.topicId) ?? [];
    bucket.push(row.id);
    byTopic.set(row.topicId, bucket);
  }
  const groups = shuffled([...byTopic.values()].map((group) => shuffled(group)));

  const result: string[] = [];
  for (let round = 0; result.length < targetCount; round++) {
    let addedThisRound = false;
    for (const group of groups) {
      if (round >= group.length) continue;
      result.push(group[round]!);
      addedThisRound = true;
    }
    if (!addedThisRound) break;
  }
  return result.slice(0, targetCount);
}

export interface TopicSummary {
  id: string;
  code: string;
  name: string;
  domainCode: string;
  domainName: string;
  /** Count of published (safe-to-serve) `PracticeItem` rows only — never `ItemDraft` rows, so a
   * student-facing caller never learns about unapproved content (design rule #3). */
  itemCount: number;
}

export interface ContentStats {
  totalPublished: number;
  totalPendingReview: number;
}

export interface DraftActivityEvent {
  id: string;
  topicName: string;
  status: ReviewStatus;
  submittedAt: Date;
  reviewedAt: Date | null;
}

/** See `ContentBankService.getGradableItem`. */
export interface GradableItemRecord extends GradableItem {
  id: string;
  topicId: string;
  type: ItemType;
}

/** See `ContentBankService.listMockExamCandidates`. */
export interface MockExamCandidate {
  id: string;
  topicId: string;
  type: ItemType;
  /** Area code, `M1`–`M4`. */
  subjectCode: string;
}

/** See `ContentBankService.listSyllabusTopicsInOrder`. */
export interface SyllabusTopicEntry {
  id: string;
  code: string;
  name: string;
  /** 0-based position in the official syllabus, across all Areas. */
  syllabusOrder: number;
  /** e.g. `M1` — the TOPCIT module code. */
  areaCode: string;
  areaName: string;
  domainCode: string;
  /** The Knowledge Map's second ring groups topics by Section (e.g. `3.4 Network Technologies`). */
  sectionId: string;
  sectionCode: string;
  sectionName: string;
  subsectionName: string;
  /** Published items only (design rule #3). */
  itemCount: number;
}

export interface PendingReviewSummary {
  count: number;
  latestSubmittedAt: Date | null;
}

export interface CreatedItemEvent {
  createdAt: Date;
  areaCode: string;
}

export interface ContentBankTotals {
  itemCountByTopicId: Map<string, number>;
  totalItems: number;
  totalPoints: number;
}

const FIXED_POINTS_BY_TYPE: Record<Exclude<ItemType, 'PERFORMANCE'>, number> = {
  [ItemType.MCQ]: MCQ_POINTS,
  [ItemType.SHORT_ANSWER]: SHORT_ANSWER_POINTS,
  [ItemType.DESCRIPTION]: DESCRIPTION_POINTS,
};

interface ListItemsQuery {
  page: number;
  pageSize: number;
  topic?: string;
  type?: ContentBankItemType;
  difficulty?: ContentBankDifficulty;
  status?: ContentBankStatus;
}

interface ListItemsResult {
  items: ContentBankItem[];
  total: number;
}

interface FetchedItems {
  items: ContentBankItem[];
  /** Total rows matching the query's `where` clause in this table — independent of `items.length`,
   * which is capped at `MAX_MERGE_FETCH`. */
  count: number;
}

// Merge-and-paginate in application code (see `listItems`) rather than a single cross-table SQL
// query — bounded by this at each source table, well past the pilot's ≥600-item scale target.
const MAX_MERGE_FETCH = 1000;

// Spreadsheet sentinels for "no value in this column" (see docs/question_bank/scripts' `usable()`
// helpers). Every importer but the MCQ one filters these out before writing `explanation` — the
// MCQ importer doesn't, so ~301 MCQ rows have the literal string "N/A" as their `explanation`,
// not a real one. `getAuthoredExplanation` must not hand a student "N/A" as their explanation.
const NO_AUTHORED_EXPLANATION = new Set(['N/A', 'No additional explanation provided.']);

// A2 (item difficulty tier naming) is deferred in DATA-MODEL.md — `difficulty` stays a bare 1-5
// integer with no agreed tier names. This bucketing into the frontend's three-tier
// `ContentBankDifficulty` is provisional until A2 is resolved.
function toContentBankDifficulty(difficulty: number): ContentBankDifficulty {
  if (difficulty <= 2) return 'easy';
  if (difficulty === 3) return 'medium';
  return 'hard';
}

function difficultyBucketRange(bucket: ContentBankDifficulty): { gte: number; lte: number } {
  if (bucket === 'easy') return { gte: 1, lte: 2 };
  if (bucket === 'medium') return { gte: 3, lte: 3 };
  return { gte: 4, lte: 5 };
}

// A2 (item difficulty tier naming) is deferred — same caveat as `toContentBankDifficulty`. Picks
// one representative int per bucket, chosen to fall inside that bucket's own
// `difficultyBucketRange` so a freshly-created item round-trips through the Content Bank filter.
function fromContentBankDifficulty(bucket: ContentBankDifficulty): number {
  if (bucket === 'easy') return 2;
  if (bucket === 'medium') return 3;
  return 4;
}

/**
 * Hand-rolled runtime check for `shortAnswer` — see `CreateContentBankItemDto`'s doc comment for
 * why this isn't a class-validator nested DTO tree. Deliberately structural/shallow (right shape,
 * right primitive types) rather than re-deriving every authoring rule (e.g. alias uniqueness) the
 * Admin UI already enforces — this exists to reject garbage, not to re-validate a trusted admin's
 * already-checked form.
 */
function assertValidShortAnswerContentData(
  value: unknown,
): asserts value is ShortAnswerContentData {
  const invalid = (): never => {
    throw new BadRequestException('Invalid shortAnswer content');
  };
  if (!value || typeof value !== 'object') invalid();
  const record = value as Record<string, unknown>;

  if (record.subtype === 'IDENTIFICATION') {
    if (typeof record.requiredCount !== 'number') invalid();
    if (!Array.isArray(record.answers) || record.answers.length === 0) invalid();
    for (const answer of record.answers as unknown[]) {
      if (!answer || typeof answer !== 'object') invalid();
      const a = answer as Record<string, unknown>;
      if (typeof a.id !== 'number' || typeof a.text !== 'string' || !Array.isArray(a.aliases)) {
        invalid();
      }
    }
    return;
  }

  // Written has nothing to validate beyond the subtype — graded like Description, against the
  // item's shared `explanation` column (see WrittenContentData's doc comment).
  if (record.subtype === 'WRITTEN') return;

  invalid();
}

/** Coding and UML/Diagram share the admin-set 40–100 `totalScore` range. */
function isValidTotalScore(value: unknown): boolean {
  return (
    typeof value === 'number' &&
    Number.isFinite(value) &&
    value >= MIN_CODING_TOTAL_SCORE &&
    value <= MAX_CODING_TOTAL_SCORE
  );
}

/** A UML/Diagram reference diagram must be draw.io XML or Mermaid text — the Add Question modal
 *  already rejects other files, this is the server-side backstop. draw.io content has to look
 *  like a draw.io file, or the grader's `parseDrawioXml` would find nothing to compare against. */
function isValidReferenceDiagram(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  const diagram = value as Record<string, unknown>;
  if (diagram.format !== 'drawio' && diagram.format !== 'mermaid') return false;
  if (typeof diagram.fileName !== 'string') return false;
  if (typeof diagram.content !== 'string') return false;
  const content = diagram.content.trim();
  if (!content || content.length > MAX_REFERENCE_DIAGRAM_CHARS) return false;
  return diagram.format === 'mermaid' || /<mxfile|<mxGraphModel/.test(content);
}

/**
 * Hand-rolled runtime check for `performance` — same reasoning as
 * `assertValidShortAnswerContentData`: Coding's 25-test-case array and the rubric-graded
 * subtypes' open-ended criteria don't map cleanly onto a class-validator nested DTO tree.
 */
function assertValidPerformanceContentData(
  value: unknown,
): asserts value is PerformanceContentData {
  const invalid = (): never => {
    throw new BadRequestException('Invalid performance content');
  };
  if (!value || typeof value !== 'object') invalid();
  const record = value as Record<string, unknown>;
  if (record.scenario !== null && typeof record.scenario !== 'string') invalid();

  if (record.subtype === 'CODING') {
    if (!Array.isArray(record.testCases) || record.testCases.length !== CODING_TEST_CASE_COUNT) {
      invalid();
    }
    for (const testCase of record.testCases as unknown[]) {
      if (!testCase || typeof testCase !== 'object') invalid();
      const t = testCase as Record<string, unknown>;
      if (typeof t.stdin !== 'string' || typeof t.expectedOutput !== 'string') invalid();
    }
    if (!isValidTotalScore(record.totalScore)) invalid();
    return;
  }

  if (record.subtype === 'UML_DIAGRAM') {
    if (!isValidTotalScore(record.totalScore)) invalid();
    if (!isValidReferenceDiagram(record.referenceDiagram)) invalid();
    return;
  }

  if (record.subtype === 'CASE_ANALYSIS') {
    if (typeof record.modelAnswer !== 'string' || !record.modelAnswer) invalid();
    if (!record.rubric || typeof record.rubric !== 'object') invalid();
    return;
  }

  invalid();
}

function fromContentBankItemType(type: ContentBankItemType): ItemType {
  switch (type) {
    case 'multiple-choice':
      return ItemType.MCQ;
    case 'short-answer':
      return ItemType.SHORT_ANSWER;
    case 'description':
      return ItemType.DESCRIPTION;
    case 'performance':
      return ItemType.PERFORMANCE;
  }
}

function toContentBankItemType(type: ItemType): ContentBankItemType {
  switch (type) {
    case ItemType.MCQ:
      return 'multiple-choice';
    case ItemType.SHORT_ANSWER:
      return 'short-answer';
    case ItemType.DESCRIPTION:
      return 'description';
    case ItemType.PERFORMANCE:
      return 'performance';
  }
}

/** `type === ItemType.PERFORMANCE` only — reads `contentData.subtype` back out for the Content
 *  Bank list's `performanceSubtype` column. Trusts the stored shape (written by `buildContentData`
 *  via `assertValidPerformanceContentData`) rather than re-validating it on every read. */
function toPerformanceSubtype(contentData: unknown): PerformanceSubtype | undefined {
  const subtype = (contentData as Record<string, unknown> | null)?.subtype;
  return subtype === 'CODING' || subtype === 'UML_DIAGRAM' || subtype === 'CASE_ANALYSIS'
    ? subtype
    : undefined;
}

/** Builds `PracticeItem`/`ItemDraft.contentData` from the type-specific fields on a create
 *  request — mirrors exactly what each `AddQuestionModal` branch sends, per `schema.prisma`'s
 *  `contentData` doc comment. Throws `BadRequestException` on a missing/malformed payload for the
 *  chosen `type` rather than silently persisting an incomplete item. Returns `unknown`, cast to
 *  `Prisma.InputJsonValue` at the single Prisma call site — Prisma's JSON input type requires an
 *  index signature that plain typed interfaces don't have, the standard escape hatch for this. */
function buildContentData(input: CreateContentBankItemInput): unknown {
  switch (input.type) {
    case 'multiple-choice': {
      if (!input.options || input.options.length < 2 || !input.correctAnswer) {
        throw new BadRequestException(
          'Multiple-choice items need at least 2 options and a correctAnswer',
        );
      }
      return { options: input.options, answer: input.correctAnswer };
    }
    case 'short-answer': {
      if (!input.shortAnswer) {
        throw new BadRequestException('Short-answer items need shortAnswer content');
      }
      assertValidShortAnswerContentData(input.shortAnswer);
      return input.shortAnswer;
    }
    case 'description': {
      if (!input.description) {
        throw new BadRequestException('Description items need description content');
      }
      return {
        scenario: input.description.scenario,
        leniencyLevel: input.description.leniencyLevel,
      };
    }
    case 'performance': {
      if (!input.performance) {
        throw new BadRequestException('Performance items need performance content');
      }
      assertValidPerformanceContentData(input.performance);
      if (input.performance.subtype === 'UML_DIAGRAM') {
        // `explanation` doubles as the UML/Diagram model answer, same as Description.
        if (!input.explanation.trim()) {
          throw new BadRequestException('UML/Diagram items need an explanation');
        }
        const { scenario, referenceDiagram, totalScore } = input.performance;
        return {
          subtype: 'UML_DIAGRAM',
          scenario,
          referenceDiagram: {
            format: referenceDiagram.format,
            fileName: referenceDiagram.fileName,
            content: referenceDiagram.content,
          },
          totalScore,
        } satisfies PerformanceContentData;
      }
      return input.performance;
    }
  }
}

@Injectable()
export class ContentBankService {
  private readonly logger = new Logger(ContentBankService.name);

  constructor(private readonly prisma: PrismaService) {}

  getModuleStatus(): ModuleStatus {
    return { module: 'content-bank', ready: true };
  }

  /**
   * @description Authors a new Content Bank item directly (human-authored, never through
   * `review-queue/` — design rule #3 only applies to AI-drafted items). `status: 'published'`
   * writes a `PracticeItem` row immediately (D1: approved by construction); `'draft'`/
   * `'under-review'` write an `ItemDraft` row instead, matching `listItems`'s reverse mapping
   * (REJECTED ↔ draft, PENDING ↔ under-review).
   * @param input - The authored item, shaped like the Admin `AddQuestionModal` form.
   * @param authorId - The authenticated admin creating the item (`PracticeItem.authorId` /
   * `ItemDraft.submittedById`).
   */
  async createItem(input: CreateContentBankItemInput, authorId: string): Promise<void> {
    // `topicId` (from the Add Question modal's Area → Section → Subsection → Topic selector) is
    // unambiguous and preferred; `topic` (a name, CSV import's only option) is a fallback — a
    // couple of real Topic names repeat across different Subsections, so name-matching alone
    // can't always tell which row is meant.
    const topic = input.topicId
      ? await this.prisma.topic.findUnique({ where: { id: input.topicId } })
      : await this.prisma.topic.findFirst({ where: { name: input.topic } });
    if (!topic) throw new NotFoundException(`No syllabus topic named "${input.topic}"`);

    if (input.subtopicId) {
      const subtopic = await this.prisma.subtopic.findUnique({ where: { id: input.subtopicId } });
      if (!subtopic || subtopic.topicId !== topic.id) {
        throw new BadRequestException('subtopicId must belong to the chosen topic');
      }
    }

    const shared = {
      topicId: topic.id,
      subtopicId: input.subtopicId ?? null,
      type: fromContentBankItemType(input.type),
      difficulty: fromContentBankDifficulty(input.difficulty),
      question: input.question,
      explanation: input.explanation,
      contentData: buildContentData(input) as Prisma.InputJsonValue,
      origin: ItemOrigin.HUMAN_AUTHORED,
    };

    if (input.status === 'published') {
      await this.prisma.practiceItem.create({ data: { ...shared, authorId } });
      return;
    }

    await this.prisma.itemDraft.create({
      data: {
        ...shared,
        status: input.status === 'under-review' ? ReviewStatus.PENDING : ReviewStatus.REJECTED,
        submittedById: authorId,
      },
    });
  }

  /** Every syllabus topic with its published-item count — safe for both the Admin Content
   * Distribution chart and the Student dashboard's available-topics list. `domainCode`/
   * `domainName` require walking up the Area → Section → Subsection → Topic chain (the domain
   * is only recorded once, on `Area`) rather than a direct relation. */
  async listTopicsWithItemCounts(): Promise<TopicSummary[]> {
    const topics = await this.prisma.topic.findMany({
      orderBy: { displayOrder: 'asc' },
      include: {
        subsection: { include: { section: { include: { area: { include: { domain: true } } } } } },
        _count: { select: { practiceItems: true } },
      },
    });
    return topics.map((topic) => ({
      id: topic.id,
      code: topic.code,
      name: topic.name,
      domainCode: topic.subsection.section.area.domain.code,
      domainName: topic.subsection.section.area.domain.name,
      itemCount: topic._count.practiceItems,
    }));
  }

  /** The full Area → Section → Subsection → Topic → Subtopic tree, for the Admin Content Bank's
   *  cascading selector (see `SyllabusTaxonomyArea`'s doc comment — an item only ever stores a
   *  `topicId`/`subtopicId`, Area/Section/Subsection exist here purely to narrow down to that). */
  async listSyllabusTaxonomy(): Promise<SyllabusTaxonomyArea[]> {
    const areas = await this.prisma.area.findMany({
      orderBy: { displayOrder: 'asc' },
      include: {
        sections: {
          orderBy: { displayOrder: 'asc' },
          include: {
            subsections: {
              orderBy: { displayOrder: 'asc' },
              include: {
                topics: {
                  orderBy: { displayOrder: 'asc' },
                  include: { subtopics: { orderBy: { displayOrder: 'asc' } } },
                },
              },
            },
          },
        },
      },
    });

    return areas.map((area) => ({
      id: area.id,
      name: area.name,
      sections: area.sections.map((section) => ({
        id: section.id,
        name: section.name,
        subsections: section.subsections.map((subsection) => ({
          id: subsection.id,
          name: subsection.name,
          topics: subsection.topics.map((topic) => ({
            id: topic.id,
            name: topic.name,
            subtopics: topic.subtopics.map((subtopic) => ({
              id: subtopic.id,
              name: subtopic.name,
            })),
          })),
        })),
      })),
    }));
  }

  /** Summary counts for the Admin dashboard's Total Questions / Awaiting Review KPI cards. */
  async getContentStats(): Promise<ContentStats> {
    const [totalPublished, totalPendingReview] = await Promise.all([
      this.prisma.practiceItem.count(),
      this.prisma.itemDraft.count({ where: { status: ReviewStatus.PENDING } }),
    ]);
    return { totalPublished, totalPendingReview };
  }

  /** Drafts still awaiting review and when the newest was submitted — the admin's review-queue
   *  notification. */
  async getPendingReviewSummary(): Promise<PendingReviewSummary> {
    const { _count, _max } = await this.prisma.itemDraft.aggregate({
      where: { status: ReviewStatus.PENDING },
      _count: { _all: true },
      _max: { submittedAt: true },
    });
    return { count: _count._all, latestSubmittedAt: _max.submittedAt };
  }

  /** Items published since `since`, with their TOPCIT subject (Area code) — the "new practice
   *  items" notifications. Capped: only per-day and per-subject counts are shown. */
  async listItemsCreatedSince(since: Date): Promise<CreatedItemEvent[]> {
    const items = await this.prisma.practiceItem.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 5000,
      select: {
        createdAt: true,
        topic: {
          select: {
            subsection: { select: { section: { select: { area: { select: { code: true } } } } } },
          },
        },
      },
    });
    return items.map((item) => ({
      createdAt: item.createdAt,
      areaCode: item.topic.subsection.section.area.code,
    }));
  }

  /** Most-recently-updated review-queue events, for the Admin dashboard's Recent Activity feed. */
  async getRecentDraftEvents(limit: number): Promise<DraftActivityEvent[]> {
    const drafts = await this.prisma.itemDraft.findMany({
      orderBy: { updatedAt: 'desc' },
      take: limit,
      include: { topic: true },
    });
    return drafts.map((draft) => ({
      id: draft.id,
      topicName: draft.topic.name,
      status: draft.status,
      submittedAt: draft.submittedAt,
      reviewedAt: draft.reviewedAt,
    }));
  }

  /**
   * @description Lists Content Bank rows for the Admin table — published `PracticeItem` rows
   * plus `ItemDraft` rows still in the review workflow (D1: two physically separate tables),
   * merged into one `ContentBankItem` shape and sorted by last update. Fetches a bounded slice
   * from each table and merges/paginates in application code rather than one query spanning both
   * tables — simplest correct thing at this project's pilot scale (NFR target: ≥600 items);
   * revisit if the content bank grows well past that.
   */
  async listItems(query: ListItemsQuery): Promise<ListItemsResult> {
    const wantsPublishedOnly = query.status === 'published';
    const wantsDraftOnly = query.status === 'draft' || query.status === 'under-review';
    const emptyFetch: FetchedItems = { items: [], count: 0 };

    const [practiceResult, draftResult] = await Promise.all([
      wantsDraftOnly ? Promise.resolve(emptyFetch) : this.fetchPracticeItems(query),
      wantsPublishedOnly ? Promise.resolve(emptyFetch) : this.fetchItemDrafts(query),
    ]);

    const merged = [...practiceResult.items, ...draftResult.items].sort(
      (a, b) => new Date(b.lastUpdated).getTime() - new Date(a.lastUpdated).getTime(),
    );

    const start = (query.page - 1) * query.pageSize;
    return {
      items: merged.slice(start, start + query.pageSize),
      // The real count matching the query, independent of the MAX_MERGE_FETCH-capped fetch above
      // — see FetchedItems. Still doesn't make rows past the cap reachable (see the class doc
      // comment on `listItems`), only reports the correct total/last-page number.
      total: practiceResult.count + draftResult.count,
    };
  }

  private async fetchPracticeItems(query: ListItemsQuery): Promise<FetchedItems> {
    const mappedType = query.type ? fromContentBankItemType(query.type) : undefined;
    const where: Prisma.PracticeItemWhereInput = {
      ...(query.topic ? { topic: { name: query.topic } } : {}),
      ...(mappedType ? { type: mappedType } : {}),
      ...(query.difficulty ? { difficulty: difficultyBucketRange(query.difficulty) } : {}),
    };

    const [items, count] = await Promise.all([
      this.prisma.practiceItem.findMany({
        where,
        include: { topic: true },
        orderBy: { updatedAt: 'desc' },
        take: MAX_MERGE_FETCH,
      }),
      this.prisma.practiceItem.count({ where }),
    ]);

    return {
      items: items.map((item) => ({
        id: item.id,
        question: item.question,
        topic: item.topic.name,
        type: toContentBankItemType(item.type),
        performanceSubtype:
          item.type === ItemType.PERFORMANCE ? toPerformanceSubtype(item.contentData) : undefined,
        difficulty: toContentBankDifficulty(item.difficulty),
        status: 'published',
        lastUpdated: item.updatedAt.toISOString(),
      })),
      count,
    };
  }

  private async fetchItemDrafts(query: ListItemsQuery): Promise<FetchedItems> {
    const mappedType = query.type ? fromContentBankItemType(query.type) : undefined;
    // APPROVED drafts are excluded by default — they're already promoted and represented as a
    // `PracticeItem` row (via `PracticeItem.draftId`), so including them here would double-list.
    const statusFilter: Prisma.ItemDraftWhereInput['status'] =
      query.status === 'draft'
        ? ReviewStatus.REJECTED
        : query.status === 'under-review'
          ? ReviewStatus.PENDING
          : { not: ReviewStatus.APPROVED };

    const where: Prisma.ItemDraftWhereInput = {
      status: statusFilter,
      ...(query.topic ? { topic: { name: query.topic } } : {}),
      ...(mappedType ? { type: mappedType } : {}),
      ...(query.difficulty ? { difficulty: difficultyBucketRange(query.difficulty) } : {}),
    };

    const [drafts, count] = await Promise.all([
      this.prisma.itemDraft.findMany({
        where,
        include: { topic: true },
        orderBy: { updatedAt: 'desc' },
        take: MAX_MERGE_FETCH,
      }),
      this.prisma.itemDraft.count({ where }),
    ]);

    return {
      items: drafts.map((draft) => ({
        id: draft.id,
        question: draft.question,
        topic: draft.topic.name,
        type: toContentBankItemType(draft.type),
        performanceSubtype:
          draft.type === ItemType.PERFORMANCE ? toPerformanceSubtype(draft.contentData) : undefined,
        difficulty: toContentBankDifficulty(draft.difficulty),
        status: draft.status === ReviewStatus.REJECTED ? 'draft' : 'under-review',
        lastUpdated: draft.updatedAt.toISOString(),
      })),
      count,
    };
  }

  /**
   * @description One published item as a student sees it before answering — every answer key
   * stripped (`toStudentItemContent`). Reads `PracticeItem` only, never `ItemDraft`, so unapproved
   * content can't be served (design rule #3).
   */
  async getStudentItem(itemId: string): Promise<StudentPracticeItem> {
    const [item] = await this.getStudentItems([itemId]);
    if (!item) throw new NotFoundException('Practice item not found');
    return item;
  }

  /** `getStudentItem` for a batch, in the order of `itemIds`; unknown ids are skipped. */
  async getStudentItems(itemIds: string[]): Promise<StudentPracticeItem[]> {
    if (itemIds.length === 0) return [];
    const rows = await this.prisma.practiceItem.findMany({
      where: { id: { in: itemIds } },
      include: { topic: true },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return itemIds.flatMap((itemId) => {
      const item = byId.get(itemId);
      if (!item) return [];
      const content = readGradableContent(item.type, item.contentData);
      return [
        {
          id: item.id,
          topicId: item.topicId,
          topicName: item.topic.name,
          difficulty: toContentBankDifficulty(item.difficulty),
          question: item.question,
          maxPoints: maxPointsFor(content),
          referenceLessonUrl: item.referenceLessonUrl ?? item.topic.referenceUrl,
          content: toStudentItemContent(content),
        },
      ];
    });
  }

  /**
   * @description Samples up to `targetCount` published MCQ items spread across topics (see
   * `sampleAcrossTopics`), then shapes them via `getStudentItems` for consistent, answer-stripped
   * output. Returns fewer than `targetCount` if the bank doesn't have enough MCQ items yet —
   * callers must handle a short/empty array, not assume the target count.
   */
  async getDiagnosticItems(targetCount = DIAGNOSTIC_ITEM_TARGET): Promise<StudentPracticeItem[]> {
    const rows = await this.prisma.practiceItem.findMany({
      where: { type: ItemType.MCQ },
      select: { id: true, topicId: true },
    });
    const itemIds = sampleAcrossTopics(rows, targetCount);
    return this.getStudentItems(itemIds);
  }

  /**
   * @description Bulk server-side grading for Diagnostic submissions — MCQ only (diagnostic items
   * are always MCQ). Fetches the real items and reads `contentData.answer` via
   * `readGradableContent`, so correctness is always decided here, never by the client (closes
   * docs/TO-RESOLVE.md #38).
   */
  async gradeMcqResponses(
    responses: { itemId: string; selectedOptionId: string }[],
  ): Promise<{ itemId: string; isCorrect: boolean }[]> {
    const itemIds = [...new Set(responses.map((r) => r.itemId))];
    const rows = await this.prisma.practiceItem.findMany({ where: { id: { in: itemIds } } });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return responses.map(({ itemId, selectedOptionId }) => {
      const item = byId.get(itemId);
      if (!item) throw new BadRequestException('One or more itemIds do not exist');
      const content = readGradableContent(item.type, item.contentData);
      if (content.type !== 'multiple-choice') {
        throw new BadRequestException('Diagnostic responses must reference multiple-choice items');
      }
      return { itemId, isCorrect: selectedOptionId === content.data.answer };
    });
  }

  /**
   * @description Every Topic flattened in official syllabus order (Area → Section → Subsection →
   * Topic, each by `displayOrder` — a Topic's own `displayOrder` is only unique within its
   * Subsection), with its Area and domain and its published-item count. The Study Roadmap's
   * ranking input and tie-breaker.
   */
  async listSyllabusTopicsInOrder(): Promise<SyllabusTopicEntry[]> {
    const areas = await this.prisma.area.findMany({
      orderBy: { displayOrder: 'asc' },
      include: {
        domain: true,
        sections: {
          orderBy: { displayOrder: 'asc' },
          include: {
            subsections: {
              orderBy: { displayOrder: 'asc' },
              include: {
                topics: {
                  orderBy: { displayOrder: 'asc' },
                  include: { _count: { select: { practiceItems: true } } },
                },
              },
            },
          },
        },
      },
    });

    const entries: SyllabusTopicEntry[] = [];
    for (const area of areas) {
      for (const section of area.sections) {
        for (const subsection of section.subsections) {
          for (const topic of subsection.topics) {
            entries.push({
              id: topic.id,
              code: topic.code,
              name: topic.name,
              syllabusOrder: entries.length,
              areaCode: area.code,
              areaName: area.name,
              domainCode: area.domain.code,
              sectionId: section.id,
              sectionCode: section.code,
              sectionName: section.name,
              subsectionName: subsection.name,
              itemCount: topic._count.practiceItems,
            });
          }
        }
      }
    }
    return entries;
  }

  /** A published item with its answer key intact — for `GradingService` only, never serialized to
   *  a client. */
  async getGradableItem(itemId: string): Promise<GradableItemRecord> {
    const [item] = await this.getGradableItems([itemId]);
    if (!item) throw new NotFoundException('Practice item not found');
    return item;
  }

  /** `getGradableItem` for a batch, keyed by id; unknown ids are absent. */
  async getGradableItems(itemIds: string[]): Promise<GradableItemRecord[]> {
    if (itemIds.length === 0) return [];
    const items = await this.prisma.practiceItem.findMany({ where: { id: { in: itemIds } } });
    return items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      type: item.type,
      question: item.question,
      explanation: item.explanation,
      content: readGradableContent(item.type, item.contentData),
    }));
  }

  /** Every published item's id, topic, type, and TOPCIT subject (Area code) — the Mock Exam
   *  paper's assembly pool. No content, so it stays cheap at the full bank's size. */
  async listMockExamCandidates(): Promise<MockExamCandidate[]> {
    const items = await this.prisma.practiceItem.findMany({
      select: {
        id: true,
        topicId: true,
        type: true,
        topic: {
          select: {
            subsection: { select: { section: { select: { area: { select: { code: true } } } } } },
          },
        },
      },
    });
    return items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      type: item.type,
      subjectCode: item.topic.subsection.section.area.code,
    }));
  }

  /**
   * @description Published-item counts per topic plus the whole bank's item/point totals, for the
   * Study Plan. Only Performance rows' `contentData` is read (their points are admin-set per item);
   * every other type's points are fixed per type, so a grouped count is enough.
   */
  async getContentBankTotals(): Promise<ContentBankTotals> {
    const [grouped, performanceItems] = await Promise.all([
      this.prisma.practiceItem.groupBy({ by: ['topicId', 'type'], _count: { _all: true } }),
      this.prisma.practiceItem.findMany({
        where: { type: ItemType.PERFORMANCE },
        select: { type: true, contentData: true },
      }),
    ]);

    const itemCountByTopicId = new Map<string, number>();
    let totalItems = 0;
    let totalPoints = 0;
    for (const row of grouped) {
      const count = row._count._all;
      itemCountByTopicId.set(row.topicId, (itemCountByTopicId.get(row.topicId) ?? 0) + count);
      totalItems += count;
      if (row.type !== ItemType.PERFORMANCE) totalPoints += FIXED_POINTS_BY_TYPE[row.type] * count;
    }
    for (const item of performanceItems) {
      totalPoints += maxPointsFor(readGradableContent(item.type, item.contentData));
    }

    return { itemCountByTopicId, totalItems, totalPoints };
  }

  /**
   * @description The item's own authored rationale (`PracticeItem.explanation` — the same text
   * shown in the answer reveal). Checked before the AI Gateway (and its cache): an item that
   * already has a real explanation never needs an AI call to explain itself. `null` when the
   * item doesn't exist, `itemId` isn't a well-formed id (`ExplainItemDto.itemId` is still
   * client-supplied at this demo/stepping-stone stage and may not reference a real
   * `PracticeItem`), or the stored value is one of the import pipeline's "no value" sentinels
   * (`NO_AUTHORED_EXPLANATION`) rather than a real authored explanation.
   */
  async getAuthoredExplanation(itemId: string): Promise<string | null> {
    try {
      const item = await this.prisma.practiceItem.findUnique({
        where: { id: itemId },
        select: { explanation: true },
      });
      const explanation = item?.explanation.trim();
      if (!explanation || NO_AUTHORED_EXPLANATION.has(explanation)) return null;
      return explanation;
    } catch (error) {
      this.logger.warn(
        `Could not look up authored explanation for item ${itemId}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  /**
   * @description `ItemExplanation` cache lookup (DATA-MODEL.md A4 — one shared explanation per
   * item, reused by every student, never regenerated per answer). `null` on a miss, including a
   * cached row from a different `model` — an `AI_MODEL` change must not serve a stale explanation
   * generated by the old model — or an `itemId` that isn't a well-formed id (same caveat as
   * `getAuthoredExplanation`).
   */
  async getCachedExplanation(itemId: string, model: string): Promise<string | null> {
    try {
      const cached = await this.prisma.itemExplanation.findUnique({ where: { itemId } });
      if (!cached || cached.model !== model) return null;
      return cached.content;
    } catch (error) {
      this.logger.warn(
        `Could not look up cached explanation for item ${itemId}: ${(error as Error).message}`,
      );
      return null;
    }
  }

  /**
   * @description Writes (or refreshes) the `ItemExplanation` cache row after a real AI Gateway
   * generation. Best-effort only — `itemId` is still client-supplied at this demo/stepping-stone
   * stage (see `ExplainItemDto`) and may not reference a real `PracticeItem`, so a cache write
   * must never fail the explanation the student already received.
   */
  async cacheExplanation(itemId: string, content: string, model: string): Promise<void> {
    try {
      await this.prisma.itemExplanation.upsert({
        where: { itemId },
        create: { itemId, content, model },
        update: { content, model, generatedAt: new Date() },
      });
    } catch (error) {
      this.logger.warn(
        `Could not cache explanation for item ${itemId}: ${(error as Error).message}`,
      );
    }
  }
}
