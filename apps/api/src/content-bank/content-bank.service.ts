import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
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
  type ContentBankItemContent,
  type ContentBankItemDetail,
  type ContentBankItemType,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type PerformanceContentData,
  type PerformanceSubtype,
  type ShortAnswerContentData,
  type SyllabusTaxonomyArea,
} from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';
import {
  CONTENT_BANK_STATUS_LABEL,
  deleteBlockedReason,
  statusMovesFor,
} from './content-bank-rules.util.js';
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

/** What a Content Bank change was about, for the other admins' notification. */
export interface ContentBankEventSubject {
  question: string;
  topicName: string;
  status: ContentBankStatus;
}

export interface CreatedContentBankItem extends ContentBankEventSubject {
  id: string;
}

export interface ContentBankStatusChange extends ContentBankEventSubject {
  /** New id when publishing turned the draft into a live item, else the same id. */
  id: string;
  from: ContentBankStatus;
}

const ITEM_TOPIC_SELECT = {
  code: true,
  name: true,
  subsection: { select: { section: { select: { area: { select: { code: true } } } } } },
} as const;

const ITEM_PERSON_SELECT = { firstName: true, lastName: true, email: true } as const;

function displayName(
  person: { firstName: string | null; lastName: string | null; email: string } | null,
): string | null {
  if (!person) return null;
  return [person.firstName, person.lastName].filter(Boolean).join(' ') || person.email;
}

/** The stored body with its answer key, in the Admin detail shape. */
function toItemContent(type: ItemType, contentData: unknown): ContentBankItemContent {
  const content = readGradableContent(type, contentData);
  switch (content.type) {
    case 'multiple-choice':
      return {
        type: 'multiple-choice',
        options: content.data.options,
        answer: content.data.answer,
      };
    case 'short-answer':
      return { type: 'short-answer', shortAnswer: content.data };
    case 'description':
      return { type: 'description', description: content.data };
    case 'performance':
      return { type: 'performance', performance: content.data };
  }
}

function draftStatus(status: ReviewStatus): ContentBankStatus {
  return status === ReviewStatus.REJECTED ? 'draft' : 'under-review';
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
  async createItem(
    input: CreateContentBankItemInput,
    authorId: string,
  ): Promise<CreatedContentBankItem> {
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
      const item = await this.prisma.practiceItem.create({ data: { ...shared, authorId } });
      return { id: item.id, question: item.question, topicName: topic.name, status: 'published' };
    }

    const draft = await this.prisma.itemDraft.create({
      data: {
        ...shared,
        status: input.status === 'under-review' ? ReviewStatus.PENDING : ReviewStatus.REJECTED,
        submittedById: authorId,
      },
    });
    return {
      id: draft.id,
      question: draft.question,
      topicName: topic.name,
      status: draftStatus(draft.status),
    };
  }

  /**
   * @description One item in full for the Admin "View question" modal, with every answer key,
   * plus what `viewerId` may do with it now (status moves and delete, each with its reason when
   * not allowed). Looks in the live items first, then in drafts still in review; an approved draft
   * is represented by its live item, so it's never returned on its own.
   * @param id - The item's id, as listed in the Content Bank table.
   * @param viewerId - The admin viewing it.
   */
  async getItemDetail(id: string, viewerId: string): Promise<ContentBankItemDetail> {
    const item = await this.prisma.practiceItem.findUnique({
      where: { id },
      include: {
        topic: { select: ITEM_TOPIC_SELECT },
        author: { select: ITEM_PERSON_SELECT },
        _count: { select: { responses: true, mockExamItems: true } },
      },
    });
    if (item) {
      const content = toItemContent(item.type, item.contentData);
      const moves = statusMovesFor({ status: 'published', submittedById: null, viewerId });
      return {
        id: item.id,
        question: item.question,
        explanation: item.explanation,
        type: toContentBankItemType(item.type),
        performanceSubtype:
          item.type === ItemType.PERFORMANCE ? toPerformanceSubtype(item.contentData) : undefined,
        difficulty: toContentBankDifficulty(item.difficulty),
        status: 'published',
        origin: item.origin === ItemOrigin.AI_DRAFTED ? 'ai-drafted' : 'human-authored',
        points: maxPointsFor(readGradableContent(item.type, item.contentData)),
        topic: { code: item.topic.code, name: item.topic.name },
        moduleCode: item.topic.subsection.section.area.code,
        createdBy: displayName(item.author),
        createdAt: item.createdAt.toISOString(),
        lastUpdated: item.updatedAt.toISOString(),
        content,
        allowedStatuses: moves.allowed,
        statusNote: moves.note,
        deleteBlockedReason: deleteBlockedReason('published', {
          responses: item._count.responses,
          mockExamUses: item._count.mockExamItems,
        }),
      };
    }

    const draft = await this.prisma.itemDraft.findUnique({
      where: { id },
      include: {
        topic: { select: ITEM_TOPIC_SELECT },
        submittedBy: { select: ITEM_PERSON_SELECT },
      },
    });
    if (!draft || draft.status === ReviewStatus.APPROVED) {
      throw new NotFoundException('Question not found');
    }
    const status = draftStatus(draft.status);
    const moves = statusMovesFor({ status, submittedById: draft.submittedById, viewerId });
    return {
      id: draft.id,
      question: draft.question,
      explanation: draft.explanation,
      type: toContentBankItemType(draft.type),
      performanceSubtype:
        draft.type === ItemType.PERFORMANCE ? toPerformanceSubtype(draft.contentData) : undefined,
      difficulty: toContentBankDifficulty(draft.difficulty),
      status,
      origin: draft.origin === ItemOrigin.AI_DRAFTED ? 'ai-drafted' : 'human-authored',
      points: maxPointsFor(readGradableContent(draft.type, draft.contentData)),
      topic: { code: draft.topic.code, name: draft.topic.name },
      moduleCode: draft.topic.subsection.section.area.code,
      createdBy: displayName(draft.submittedBy),
      createdAt: draft.createdAt.toISOString(),
      lastUpdated: draft.updatedAt.toISOString(),
      content: toItemContent(draft.type, draft.contentData),
      allowedStatuses: moves.allowed,
      statusNote: moves.note,
      deleteBlockedReason: null,
    };
  }

  /**
   * @description Moves an item to another status, following `statusMovesFor`. Draft ↔ Under
   * review only flips the draft's status. Under review → Published is an approval: in one
   * transaction the draft is marked approved with this admin as reviewer and copied into a new
   * live item linked back to it (`draftId`), the same promotion the review workflow uses, so AI
   * drafts only ever go live through a second admin (design rule #3).
   * @param id - The item's id.
   * @param next - The status to move it to.
   * @param actorId - The admin making the change (must differ from the submitter to publish).
   */
  async updateItemStatus(
    id: string,
    next: ContentBankStatus,
    actorId: string,
  ): Promise<ContentBankStatusChange> {
    const live = await this.prisma.practiceItem.findUnique({ where: { id }, select: { id: true } });
    if (live) {
      throw new ConflictException(
        "Published questions can't be moved back, because students may already have answered them.",
      );
    }

    const draft = await this.prisma.itemDraft.findUnique({
      where: { id },
      include: { topic: { select: { name: true } } },
    });
    if (!draft || draft.status === ReviewStatus.APPROVED) {
      throw new NotFoundException('Question not found');
    }

    const from = draftStatus(draft.status);
    if (from === next) {
      return { id, from, status: next, question: draft.question, topicName: draft.topic.name };
    }
    const moves = statusMovesFor({
      status: from,
      submittedById: draft.submittedById,
      viewerId: actorId,
    });
    if (!moves.allowed.includes(next)) {
      const reason =
        next === 'published' && from === 'under-review'
          ? moves.note
          : `A question can't move from ${CONTENT_BANK_STATUS_LABEL[from]} to ${CONTENT_BANK_STATUS_LABEL[next]}.`;
      throw next === 'published' && from === 'under-review'
        ? new ForbiddenException(reason)
        : new BadRequestException(reason);
    }

    if (next !== 'published') {
      await this.prisma.itemDraft.update({
        where: { id },
        data: {
          status: next === 'under-review' ? ReviewStatus.PENDING : ReviewStatus.REJECTED,
          ...(next === 'under-review' ? { submittedAt: new Date() } : {}),
        },
      });
      return { id, from, status: next, question: draft.question, topicName: draft.topic.name };
    }

    const promoted = await this.prisma.$transaction(async (tx) => {
      await tx.itemDraft.update({
        where: { id },
        data: { status: ReviewStatus.APPROVED, reviewerId: actorId, reviewedAt: new Date() },
      });
      return tx.practiceItem.create({
        data: {
          questionCode: draft.questionCode,
          topicId: draft.topicId,
          subtopicId: draft.subtopicId,
          authorId: draft.submittedById,
          draftId: draft.id,
          type: draft.type,
          difficulty: draft.difficulty,
          question: draft.question,
          explanation: draft.explanation,
          contentData: draft.contentData as Prisma.InputJsonValue,
          origin: draft.origin,
          referenceLessonUrl: draft.referenceLessonUrl,
        },
        select: { id: true },
      });
    });
    return {
      id: promoted.id,
      from,
      status: 'published',
      question: draft.question,
      topicName: draft.topic.name,
    };
  }

  /**
   * @description Permanently deletes an item. Drafts can always go; a live item only while no
   * student answer or Mock Exam paper references it (`deleteBlockedReason`, also enforced by the
   * database). Returns what was deleted for the other admins' notification.
   * @param id - The item's id.
   */
  async deleteItem(id: string): Promise<ContentBankEventSubject> {
    const item = await this.prisma.practiceItem.findUnique({
      where: { id },
      include: {
        topic: { select: { name: true } },
        _count: { select: { responses: true, mockExamItems: true } },
      },
    });
    if (item) {
      const blocked = deleteBlockedReason('published', {
        responses: item._count.responses,
        mockExamUses: item._count.mockExamItems,
      });
      if (blocked) throw new ConflictException(blocked);
      try {
        await this.prisma.practiceItem.delete({ where: { id } });
      } catch (error) {
        // An answer or Mock Exam paper arrived between the check and the delete (FK Restrict).
        if ((error as { code?: string }).code === 'P2003') {
          throw new ConflictException(
            "Students have already answered this question, so it can't be deleted.",
          );
        }
        throw error;
      }
      return { question: item.question, topicName: item.topic.name, status: 'published' };
    }

    const draft = await this.prisma.itemDraft.findUnique({
      where: { id },
      include: { topic: { select: { name: true } } },
    });
    if (!draft || draft.status === ReviewStatus.APPROVED) {
      throw new NotFoundException('Question not found');
    }
    await this.prisma.itemDraft.delete({ where: { id } });
    return {
      question: draft.question,
      topicName: draft.topic.name,
      status: draftStatus(draft.status),
    };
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
