import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  ContextType,
  POOL_QUESTION_FILTER,
  PUBLISHED_QUESTION_FILTER,
  QuestionType,
  ReviewStatus,
  type Prisma,
} from '@topsprep/db';
import {
  DESCRIPTIVE_POINTS,
  MCQ_POINTS,
  SHORT_ANSWER_POINTS,
  type StudentPracticeItem,
  type ContentBankItem,
  type ContentBankItemContent,
  type ContentBankItemDetail,
  type ContentBankItemType,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type LibraryQuestionType,
  buildQuestionChildRows,
  isCodeBlankItem,
  QuestionChildRowsError,
  type PracticalKindValue,
  type PracticeItemContext,
  type SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { parseDrawioXml } from './grading/drawio.util.js';
import { PrismaService } from '../prisma/index.js';
import {
  CONTENT_BANK_STATUS_LABEL,
  deleteBlockedReason,
  statusMovesFor,
} from './content-bank-rules.util.js';
import {
  deterministicImportId,
  PUBLISH_REQUIRES_ADMIN_MESSAGE,
} from './content-bank-import.util.js';
import type { GradableItem } from './grading/grading.service.js';
import {
  maxPointsFor,
  readGradableContent,
  toStudentItemContent,
  type QuestionContentRow,
} from './grading/item-content.util.js';

interface ModuleStatus {
  module: string;
  ready: boolean;
}

export interface TopicSummary {
  id: string;
  name: string;
  /** The dotted syllabus number, e.g. `1.4.1` — used to disambiguate a repeated Topic name. */
  code: string;
  /** Count of published (safe-to-serve) `Question` rows only — never `QuestionDraft` rows, so a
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
  createdAt: Date;
  updatedAt: Date;
}

/** See `ContentBankService.getGradableItem`. */
export interface GradableItemRecord extends GradableItem {
  id: string;
  topicId: string;
  type: QuestionType;
  /** Shown after answering/revealing — `Question.aiExplanationText`. */
  aiExplanationText: string;
}

/** See `ContentBankService.listMockExamCandidates`. */
export interface MockExamCandidate {
  id: string;
  topicId: string;
  type: QuestionType;
  /** Domain code, `M1`–`M4`. */
  subjectCode: string;
  /** A fill-in-the-blank code item (`isCodeBlankItem`) — every paper gets one when the bank has
   *  any. */
  codeBlank: boolean;
}

/** See `ContentBankService.listSyllabusTopicsInOrder`. */
export interface SyllabusTopicEntry {
  id: string;
  name: string;
  /** The topic's own dotted syllabus code, e.g. `1.4.1.2` (`Topic.code`) — the Knowledge Map's
   *  leaf-node label; truthful even though it's one segment longer than the Std doc's 3-level
   *  `1.1.1` numbering, since the schema later grew a Subsection layer the Std doc predates. */
  topicCode: string;
  /** 0-based position in the official syllabus, across all Domains. */
  syllabusOrder: number;
  /** e.g. `M1` — the TOPCIT module code. */
  areaCode: string;
  areaName: string;
  /** The Knowledge Map's second ring groups topics by Section (e.g. `Network Technologies`). */
  sectionId: string;
  sectionName: string;
  /** The dotted syllabus number, e.g. `1.4`. */
  sectionCode: string;
  subsectionName: string;
  /** Published items only (design rule #3). */
  itemCount: number;
}

/** One item under a Topic, Library-safe (no answer key) — see `ContentBankService.listLibraryTopics`. */
export interface RawLibraryItem {
  id: string;
  type: LibraryQuestionType;
  question: string;
  createdAt: Date;
}

/** One Topic (the Library's "Subtopic" — see `library.interface.ts`) with its Domain/Section
 *  context and published items, in syllabus order. Consumed by `student/library-overview.util.ts`. */
export interface RawLibraryTopic {
  topicId: string;
  topicName: string;
  /** The Topic's official syllabus code, e.g. `1.1.1__SOFTWARE_REUSE`. */
  topicCode: string;
  sectionId: string;
  sectionName: string;
  /** The Section's official syllabus code, e.g. `1.1`. */
  sectionCode: string;
  /** `Section.description` (Markdown source) — shown when the Section row is expanded. */
  sectionDescription: string;
  areaCode: string;
  areaName: string;
  /** The Topic's parent `Subsection.description` (Markdown source) — `Topic` itself has no
   *  description column, and the Subsection layer is otherwise flattened away here, but its text
   *  is still the closest real syllabus description a Subtopic card has to show. */
  subsectionDescription: string;
  items: RawLibraryItem[];
}

/** One page of a single Topic's published, Library-safe items — see
 *  `ContentBankService.listTopicQuestions`. */
export interface RawLibraryTopicQuestionsPage {
  /** The Topic's official syllabus code, e.g. `1.1.1__SOFTWARE_REUSE` — for the caller to derive
   *  each item's display number (`library-overview.util.ts#topicDisplayNum`). */
  topicCode: string;
  items: RawLibraryItem[];
  /** Every published item in this Topic, not just the ones on this page. */
  total: number;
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

// CRITICAL_THINKING is excluded too — its points are the admin-set `criticalThinkingScore`
// column, not a fixed amount.
const FIXED_POINTS_BY_TYPE: Record<Exclude<QuestionType, 'CRITICAL_THINKING'>, number> = {
  [QuestionType.MULTIPLE_CHOICE]: MCQ_POINTS,
  [QuestionType.SHORT_ANSWER]: SHORT_ANSWER_POINTS,
  [QuestionType.DESCRIPTIVE]: DESCRIPTIVE_POINTS,
};

interface ListItemsQuery {
  page: number;
  pageSize: number;
  /** Each filter holds one or several values: OR inside a filter, AND across filters. */
  topic?: string[];
  /** `Domain.id`s. */
  domain?: number[];
  type?: ContentBankItemType[];
  status?: ContentBankStatus[];
  /** Case-insensitive match on the question text or its topic name. */
  search?: string;
  sortBy?: 'updated' | 'question' | 'topic' | 'type';
  sortDir?: 'asc' | 'desc';
  /** A specific practical kind, or `any` for every practical question. */
  practicalKind?: PracticalKindValue | 'any';
}

interface ListItemsResult {
  items: ContentBankItem[];
  total: number;
}

/** Upper bound on the Review queue's list (every question not yet published). */
const MAX_REVIEW_DRAFTS = 1000;

function fromContentBankItemType(type: ContentBankItemType): QuestionType {
  switch (type) {
    case 'multiple-choice':
      return QuestionType.MULTIPLE_CHOICE;
    case 'short-answer':
      return QuestionType.SHORT_ANSWER;
    case 'description':
      return QuestionType.DESCRIPTIVE;
    case 'critical-thinking':
      return QuestionType.CRITICAL_THINKING;
  }
}

function toContentBankItemType(type: QuestionType): ContentBankItemType {
  switch (type) {
    case QuestionType.MULTIPLE_CHOICE:
      return 'multiple-choice';
    case QuestionType.SHORT_ANSWER:
      return 'short-answer';
    case QuestionType.DESCRIPTIVE:
      return 'description';
    case QuestionType.CRITICAL_THINKING:
      return 'critical-thinking';
  }
}

/** The nested-create inputs `createItem` builds for `Question.mcqOption`/`modelAnswer`/
 *  `contextBlock` — shared between the `published` (`Question`) and draft (`QuestionDraft`)
 *  paths, since both attach the same child rows. */
interface ChildCreates {
  mcqOption?: Prisma.MCQOptionCreateWithoutQuestionInput;
  modelAnswer?: Prisma.ModelAnswerCreateWithoutQuestionInput;
  contextBlock?: Prisma.ContextBlockCreateWithoutQuestionInput;
  criticalThinkingScore: number | null;
  /** Set only for a Practical Playground item. */
  practicalKind?: PracticalKindValue;
}

/** Builds the type-specific child rows from a create request via the shared
 *  `buildQuestionChildRows` (also used by the simulation-exam importer), turning its validation
 *  error into a `BadRequestException` rather than silently persisting an incomplete item. */
function buildChildCreates(input: CreateContentBankItemInput): ChildCreates {
  try {
    const rows = buildQuestionChildRows(input, {
      countLabelledDiagramShapes: (xml) =>
        parseDrawioXml(xml).nodes.filter((node) => node.label.trim().length > 0).length,
    });
    return {
      ...rows,
      // `StaticRubricCriterion[]` is plain JSON-shaped data; Prisma's `InputJsonValue` just needs
      // the cast since it can't structurally see through `@topsprep/types`'s own interface.
      modelAnswer: rows.modelAnswer
        ? {
            ...rows.modelAnswer,
            rubric: rows.modelAnswer.rubric as Prisma.InputJsonValue | undefined,
          }
        : undefined,
    };
  } catch (error) {
    if (error instanceof QuestionChildRowsError) throw new BadRequestException(error.message);
    throw error;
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
  id: string;
  from: ContentBankStatus;
  /** Who wrote it, for the activity history. `null` when unknown (older rows) or AI-generated. */
  authorId: string | null;
}

export interface DeletedContentBankItem extends ContentBankEventSubject {
  authorId: string | null;
}

/** One question still in the review workflow, in full, with its review audit fields — what the
 *  Review queue lists. See `ContentBankService.listReviewDrafts`. */
export interface ReviewDraftRecord {
  id: string;
  question: string;
  context: PracticeItemContext | null;
  explanation: string;
  type: ContentBankItemType;
  points: number;
  topic: { id: string; code: string; name: string };
  moduleCode: string;
  reviewStatus: ReviewStatus;
  submittedById: string | null;
  lastEditedById: string | null;
  submittedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  rejectionReason: string | null;
  rejectedById: string | null;
  rejectedAt: Date | null;
  content: ContentBankItemContent;
}

const REVIEW_DRAFT_INCLUDE = {
  topic: true,
  domain: { select: { code: true } },
  mcqOption: true,
  modelAnswer: true,
  contextBlock: { include: { image: true } },
  questionDraft: true,
} satisfies Prisma.QuestionInclude;

type ReviewDraftRow = Prisma.QuestionGetPayload<{ include: typeof REVIEW_DRAFT_INCLUDE }>;

/** Throws on malformed stored content (see `readGradableContent`), so callers listing many rows
 *  can skip the bad one. */
function toReviewDraftRecord(row: ReviewDraftRow): ReviewDraftRecord {
  const draft = row.questionDraft!;
  return {
    id: row.id,
    question: row.questionText,
    context: toPracticeItemContext(row.contextBlock),
    explanation: row.aiExplanationText,
    type: toContentBankItemType(row.type),
    points: maxPointsFor(readGradableContent(row)),
    topic: { id: row.topic.id, code: row.topic.code, name: row.topic.name },
    moduleCode: row.domain.code,
    reviewStatus: draft.status,
    submittedById: draft.submittedById,
    lastEditedById: draft.lastEditedById,
    submittedAt: draft.submittedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    rejectionReason: draft.rejectionReason,
    rejectedById: draft.rejectedById,
    rejectedAt: draft.rejectedAt,
    content: toItemContent(row),
  };
}

/** The stored body with its answer key, in the Admin detail shape — same variants as
 *  `GradableContent`, just re-tagged to the `@topsprep/types` shape the View modal expects. */
function toItemContent(row: QuestionContentRow): ContentBankItemContent {
  const content = readGradableContent(row);
  switch (content.type) {
    case 'multiple-choice':
      return {
        type: 'multiple-choice',
        options: content.data.options,
        answer: content.data.answer,
      };
    case 'short-answer':
      // A fill-in-the-blank code item is graded like a short answer but is still a Critical
      // Thinking / CODE question in the bank, so the admin sees it as one.
      if (content.score !== undefined) {
        return {
          type: 'critical-thinking',
          criticalThinking: {
            modelAnswerText: content.data.answers
              .map((answer, index) => `${String.fromCharCode(0x24b6 + index)}: ${answer}`)
              .join('\n'),
          },
          criticalThinkingScore: content.score,
          practicalKind: 'CODE',
        };
      }
      return { type: 'short-answer', shortAnswer: content.data };
    case 'description':
      return { type: 'description', description: content.data };
    case 'critical-thinking':
      return {
        type: 'critical-thinking',
        criticalThinking: content.data,
        criticalThinkingScore: content.score,
      };
    case 'diagram':
      return {
        type: 'critical-thinking',
        // A diagram item's answer key is its model diagram; there is no model answer text.
        criticalThinking: { modelAnswerText: '' },
        criticalThinkingScore: content.score,
        practicalKind: content.data.practicalKind,
        modelDiagramXml: content.data.modelDiagramXml,
      };
    case 'code':
      return {
        type: 'critical-thinking',
        criticalThinking: { modelAnswerText: content.data.modelCode },
        criticalThinkingScore: content.score,
        practicalKind: 'CODE',
      };
  }
}

/** The Content Bank has no "Rejected" status of its own: a question sent back with a reason is
 *  shown as a Draft here, and as Rejected in the Review queue. */
function draftStatus(status: ReviewStatus): ContentBankStatus {
  return status === ReviewStatus.PENDING ? 'under-review' : 'draft';
}

/** The `QuestionDraft` statuses that make up the Content Bank's "Draft" filter. */
const DRAFT_REVIEW_STATUSES = [ReviewStatus.DRAFT, ReviewStatus.REJECTED];

/** Which `Question` rows the Content Bank list shows for a status filter. With no filter: every
 *  published question and every one still in review. APPROVED drafts never persist — the draft
 *  row is deleted the moment the question is published. */
/** The primary sort for the list; newest change first unless the admin picked a column. */
function listOrderBy(
  sortBy: ListItemsQuery['sortBy'],
  sortDir: ListItemsQuery['sortDir'] = 'desc',
): Prisma.QuestionOrderByWithRelationInput {
  switch (sortBy) {
    case 'question':
      return { questionText: sortDir };
    case 'topic':
      return { topic: { name: sortDir } };
    case 'type':
      return { type: sortDir };
    case 'updated':
    case undefined:
      return { updatedAt: sortDir };
  }
}

function listStatusFilter(statuses: ContentBankStatus[] | undefined): Prisma.QuestionWhereInput {
  if (!statuses?.length) return singleStatusFilter(undefined);
  if (statuses.length === 1) return singleStatusFilter(statuses[0]);
  return { OR: [...new Set(statuses)].map((status) => singleStatusFilter(status)) };
}

function singleStatusFilter(status: ContentBankStatus | undefined): Prisma.QuestionWhereInput {
  switch (status) {
    case 'published':
      return PUBLISHED_QUESTION_FILTER;
    case 'draft':
      return { questionDraft: { status: { in: DRAFT_REVIEW_STATUSES } } };
    case 'under-review':
      return { questionDraft: { status: ReviewStatus.PENDING } };
    case undefined:
      return {
        OR: [
          PUBLISHED_QUESTION_FILTER,
          { questionDraft: { status: { not: ReviewStatus.APPROVED } } },
        ],
      };
  }
}

/** Why `actorId` may not publish this draft: nobody approves their own question or their own
 *  edit. `null` when they may. Shared with the Review queue, so the Content Bank can't be used
 *  to get around it. */
export function selfApprovalBlockedReason(
  draft: { submittedById: string | null; lastEditedById: string | null },
  actorId: string,
): string | null {
  if (draft.submittedById === actorId) {
    return 'You submitted this question, so someone else has to approve it.';
  }
  if (draft.lastEditedById === actorId) {
    return 'You made the last edit, so someone else has to check and approve it.';
  }
  return null;
}

/** The `QuestionDraft` columns a status move writes. Sending for review stamps `submittedAt` and
 *  clears an earlier rejection, since the author has now dealt with it. */
function draftStatusData(next: 'draft' | 'under-review'): Prisma.QuestionDraftUpdateInput {
  if (next === 'draft') return { status: ReviewStatus.DRAFT };
  return {
    status: ReviewStatus.PENDING,
    submittedAt: new Date(),
    rejectionReason: null,
    rejectedBy: { disconnect: true },
    rejectedAt: null,
  };
}

/** Shape `toPracticeItemContext` needs from a fetched `Question.contextBlock` relation —
 *  `include: { contextBlock: { include: { image: true } } }`. */
interface ContextBlockRow {
  contextType: ContextType;
  contextTextcode: string | null;
  image: { imagePath: string; altText: string } | null;
}

/**
 * @description Reverse of `buildContextBlockCreate` — turns a fetched `ContextBlock` (+`image`)
 * row back into the `PracticeItemContext` the frontend/grading prompt expects. `null` input (no
 * context block — most questions have none) maps to `null`. Throws as a 500 (never silently
 * drops) on a row that violates the app-enforced textcode/image split
 * (`context_blocks_textcode_scoped` only covers the textcode half) — malformed server data is the
 * server's fault, same posture as `readGradableContent`.
 */
function toPracticeItemContext(contextBlock: ContextBlockRow | null): PracticeItemContext | null {
  if (!contextBlock) return null;
  if (contextBlock.contextType === ContextType.TEXTCODE) {
    if (!contextBlock.contextTextcode) {
      throw new InternalServerErrorException('Context block is malformed');
    }
    return { type: 'text', markdown: contextBlock.contextTextcode };
  }
  if (!contextBlock.image) {
    throw new InternalServerErrorException('Context block is malformed');
  }
  return {
    type: 'image',
    imageUrl: contextBlock.image.imagePath,
    altText: contextBlock.image.altText,
  };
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
   * `review-queue/` — design rule #3 only applies to AI-drafted items). Always writes a
   * `Question` row with its full content (shared regardless of lifecycle state — see
   * `Question`'s doc comment); `status: 'published'` additionally attaches a `QuestionItem`
   * marker (D1: approved by construction), while `'draft'`/`'under-review'` attach a
   * `QuestionDraft` marker instead, matching `listItems`'s reverse mapping (DRAFT ↔ draft,
   * PENDING ↔ under-review), with `authorId` recorded as its author for the Review queue.
   * @param input - The authored item, shaped like the Admin `AddQuestionModal` form.
   * @param authorId - Who is adding it.
   * @param id - Set only by `upsertItem`, for a brand-new `importKey` — the id it already
   * committed to before finding no existing row at it.
   */
  async createItem(
    input: CreateContentBankItemInput,
    authorId: string,
    id?: string,
  ): Promise<CreatedContentBankItem> {
    const { topic, domainId } = await this.resolveTopic(input);

    const { mcqOption, modelAnswer, contextBlock, criticalThinkingScore, practicalKind } =
      buildChildCreates(input);
    const underReview = input.status === 'under-review';

    const created = await this.prisma.question.create({
      data: {
        ...(id ? { id } : {}),
        domainId,
        topicId: topic.id,
        type: fromContentBankItemType(input.type),
        questionText: input.question,
        aiExplanationText: input.aiExplanationText,
        criticalThinkingScore,
        practicalKind: practicalKind ?? null,
        ...(mcqOption ? { mcqOption: { create: mcqOption } } : {}),
        ...(modelAnswer ? { modelAnswer: { create: modelAnswer } } : {}),
        ...(contextBlock ? { contextBlock: { create: contextBlock } } : {}),
        ...(input.status === 'published'
          ? { questionItem: { create: {} } }
          : {
              questionDraft: {
                create: {
                  status: underReview ? ReviewStatus.PENDING : ReviewStatus.DRAFT,
                  submittedBy: { connect: { id: authorId } },
                  submittedAt: underReview ? new Date() : null,
                },
              },
            }),
      },
    });
    return {
      id: created.id,
      question: created.questionText,
      topicName: topic.name,
      status: input.status,
    };
  }

  /**
   * @description Whether `input.importKey`, scoped to `authorId`, already names a question from
   * an earlier import — and if so, its id and current publish status. `null` for a brand-new key
   * (or no key at all).
   */
  private async findImportTarget(
    authorId: string,
    importKey: string,
  ): Promise<{ id: string; status: ContentBankStatus } | null> {
    const id = deterministicImportId(authorId, importKey);
    const existing = await this.prisma.question.findUnique({
      where: { id },
      select: {
        questionItem: { select: { id: true } },
        questionDraft: { select: { status: true } },
      },
    });
    if (!existing) return null;
    return {
      id,
      status: existing.questionItem ? 'published' : draftStatus(existing.questionDraft!.status),
    };
  }

  /**
   * @description The CSV/XLSX import path's per-row entry point. A row with no `importKey` always
   * creates a new question, exactly like `createItem` — `mayAuthorAsPublished` gates that the same
   * way `AdminContentBankService.assertMayAuthorWithStatus` does for a single Add Question. A row
   * whose `importKey` matches an earlier import (same admin, same key) instead updates that
   * question's content in place via `updatePublishedContent`/`updateDraftContent` — its publish
   * status is never touched by an update, so `mayAuthorAsPublished`/`input.status` don't apply
   * once a target is found.
   * @param input - The row, shaped like `createItem`'s.
   * @param authorId - Who is importing.
   * @param mayAuthorAsPublished - Whether this admin may create (not update) a question straight
   * as Published.
   */
  async upsertItem(
    input: CreateContentBankItemInput,
    authorId: string,
    mayAuthorAsPublished: boolean,
  ): Promise<CreatedContentBankItem & { wasCreated: boolean }> {
    const target = input.importKey ? await this.findImportTarget(authorId, input.importKey) : null;

    if (!target) {
      if (input.status === 'published' && !mayAuthorAsPublished) {
        throw new ForbiddenException(PUBLISH_REQUIRES_ADMIN_MESSAGE);
      }
      const id = input.importKey ? deterministicImportId(authorId, input.importKey) : undefined;
      const created = await this.createItem(input, authorId, id);
      return { ...created, wasCreated: true };
    }

    if (target.status === 'published') {
      const { question, topicName } = await this.updatePublishedContent(target.id, input);
      return { id: target.id, question, topicName, status: 'published', wasCreated: false };
    }
    const { topic } = await this.resolveTopic(input);
    await this.updateDraftContent(target.id, input, authorId);
    return {
      id: target.id,
      question: input.question,
      topicName: topic.name,
      status: target.status,
      wasCreated: false,
    };
  }

  /**
   * @description The syllabus topic a create/edit request points at. `topicId` (from the Add
   * Question modal's Domain → Section → Subsection → Topic selector) is unambiguous and preferred;
   * `topic` (a name, CSV import's only option) is a fallback — a couple of real Topic names repeat
   * across different Subsections, so name-matching alone can't always tell which row is meant.
   */
  private async resolveTopic(
    input: Pick<CreateContentBankItemInput, 'topic' | 'topicId'>,
  ): Promise<{ topic: { id: string; name: string }; domainId: number }> {
    const include = { subsection: { select: { section: { select: { domainId: true } } } } };
    const topic = input.topicId
      ? await this.prisma.topic.findUnique({ where: { id: input.topicId }, include })
      : await this.prisma.topic.findFirst({ where: { name: input.topic }, include });
    if (!topic) throw new NotFoundException(`No syllabus topic named "${input.topic}"`);
    return { topic, domainId: topic.subsection.section.domainId };
  }

  /**
   * @description Every question still in the review workflow (Draft, Under review or Rejected),
   * in full, for the Review queue. A row whose stored content is malformed is left out and
   * logged, so one bad row can't take the whole queue down.
   */
  async listReviewDrafts(): Promise<ReviewDraftRecord[]> {
    const rows = await this.prisma.question.findMany({
      where: { questionDraft: { status: { not: ReviewStatus.APPROVED } } },
      include: REVIEW_DRAFT_INCLUDE,
      take: MAX_REVIEW_DRAFTS,
    });
    return rows.flatMap((row) => {
      try {
        return [toReviewDraftRecord(row)];
      } catch (error) {
        this.logger.warn(
          `Skipping review draft ${row.id}: ${error instanceof Error ? error.message : 'malformed content'}`,
        );
        return [];
      }
    });
  }

  /** One question still in the review workflow, in full. */
  async getReviewDraft(id: string): Promise<ReviewDraftRecord> {
    const row = await this.prisma.question.findUnique({
      where: { id },
      include: REVIEW_DRAFT_INCLUDE,
    });
    if (!row?.questionDraft || row.questionDraft.status === ReviewStatus.APPROVED) {
      throw new NotFoundException('This question is no longer in the review queue.');
    }
    return toReviewDraftRecord(row);
  }

  /**
   * @description Replaces a not-yet-published question's content (topic, type, text, explanation,
   * answer key, context block) and records `editorId` as its last editor — who then can't approve
   * it. Published questions go through `updatePublishedContent` instead.
   * @param id - The question's id.
   * @param input - The edited question, shaped like the Add Question form. `status` is ignored.
   * @param editorId - Who is editing it.
   */
  async updateDraftContent(
    id: string,
    input: CreateContentBankItemInput,
    editorId: string,
  ): Promise<void> {
    const existing = await this.prisma.question.findUnique({
      where: { id },
      select: {
        questionItem: { select: { id: true } },
        questionDraft: { select: { status: true } },
      },
    });
    if (existing?.questionItem) {
      throw new ConflictException(
        'Published questions are edited from the Content Bank, not the Review queue.',
      );
    }
    if (!existing?.questionDraft || existing.questionDraft.status === ReviewStatus.APPROVED) {
      throw new NotFoundException('This question is no longer in the review queue.');
    }
    await this.replaceContent(id, input, editorId);
  }

  /**
   * @description Replaces a PUBLISHED question's content in place, from the Content Bank. It stays
   * published and keeps its id, so students' past answers and Mock Exam slots still point at it.
   * Those answers were given to the old wording, though, so the type can't change once the
   * question has been answered or sits on a Mock Exam paper (the stored answers would no longer
   * fit it). Everything else may change.
   * @param id - The question's id.
   * @param input - The edited question, shaped like the Add Question form. `status` is ignored.
   * @returns The edited question's text and topic, for the activity history and notice.
   */
  async updatePublishedContent(
    id: string,
    input: CreateContentBankItemInput,
  ): Promise<{ question: string; topicName: string }> {
    const existing = await this.prisma.question.findUnique({
      where: { id },
      select: {
        type: true,
        questionItem: { select: { id: true } },
        _count: { select: { responses: true, mockExamItems: true } },
      },
    });
    if (!existing) throw new NotFoundException('Question not found');
    if (!existing.questionItem) {
      throw new ConflictException(
        'Only published questions are edited here. Edit drafts and questions under review in the Review queue.',
      );
    }
    const answered = existing._count.responses > 0 || existing._count.mockExamItems > 0;
    if (answered && fromContentBankItemType(input.type) !== existing.type) {
      throw new ConflictException(
        "This question has been answered or is on a Mock Exam paper, so its type can't change. You can still edit its wording and answers.",
      );
    }
    const topicName = await this.replaceContent(id, input, null);
    return { question: input.question, topicName };
  }

  /**
   * Swaps in new content. The type-specific child rows are deleted and recreated in one
   * transaction, since the type itself may change. `editorId` is set as a draft's last editor, and
   * is `null` for a published question (it has no draft row).
   * @returns The name of the question's (possibly new) topic.
   */
  private async replaceContent(
    id: string,
    input: CreateContentBankItemInput,
    editorId: string | null,
  ): Promise<string> {
    const { topic, domainId } = await this.resolveTopic(input);
    const { mcqOption, modelAnswer, contextBlock, criticalThinkingScore, practicalKind } =
      buildChildCreates(input);

    await this.prisma.$transaction([
      this.prisma.mCQOption.deleteMany({ where: { id } }),
      this.prisma.modelAnswer.deleteMany({ where: { id } }),
      this.prisma.contextBlock.deleteMany({ where: { id } }),
      this.prisma.question.update({
        where: { id },
        data: {
          domainId,
          topicId: topic.id,
          type: fromContentBankItemType(input.type),
          questionText: input.question,
          aiExplanationText: input.aiExplanationText,
          criticalThinkingScore,
          practicalKind: practicalKind ?? null,
          ...(mcqOption ? { mcqOption: { create: mcqOption } } : {}),
          ...(modelAnswer ? { modelAnswer: { create: modelAnswer } } : {}),
          ...(contextBlock ? { contextBlock: { create: contextBlock } } : {}),
          ...(editorId
            ? { questionDraft: { update: { lastEditedBy: { connect: { id: editorId } } } } }
            : {}),
        },
      }),
    ]);
    return topic.name;
  }

  /**
   * @description One item in full for the Admin "View question" modal, with every answer key,
   * plus what the viewer may do with it now (status moves and delete, each with its reason when
   * not allowed). A `Question` row is "published" iff it has a `questionItem` marker, else
   * "draft"/"under-review" per its `questionDraft` marker — never both at once (app-enforced, see
   * `Question`'s doc comment).
   * @param id - The item's id, as listed in the Content Bank table.
   * @param viewerId - Who is looking: Publish isn't offered on their own question or own edit.
   */
  async getItemDetail(id: string, viewerId: string): Promise<ContentBankItemDetail> {
    const item = await this.prisma.question.findUnique({
      where: { id },
      include: {
        topic: true,
        domain: { select: { code: true } },
        mcqOption: true,
        modelAnswer: true,
        contextBlock: { include: { image: true } },
        questionItem: { select: { id: true } },
        questionDraft: { select: { status: true, submittedById: true, lastEditedById: true } },
        _count: { select: { responses: true, mockExamItems: true } },
      },
    });
    if (!item || (!item.questionItem && !item.questionDraft)) {
      throw new NotFoundException('Question not found');
    }

    const status: ContentBankStatus = item.questionItem
      ? 'published'
      : draftStatus(item.questionDraft!.status);
    const moves = statusMovesFor(status);
    const selfApproval =
      status === 'under-review' ? selfApprovalBlockedReason(item.questionDraft!, viewerId) : null;
    if (selfApproval) {
      moves.allowed = moves.allowed.filter((move) => move !== 'published');
      moves.note = selfApproval;
    }
    return {
      id: item.id,
      question: item.questionText,
      context: toPracticeItemContext(item.contextBlock),
      explanation: item.aiExplanationText,
      type: toContentBankItemType(item.type),
      status,
      points: maxPointsFor(readGradableContent(item)),
      topic: { id: item.topic.id, code: item.topic.code, name: item.topic.name },
      moduleCode: item.domain.code,
      createdAt: item.createdAt.toISOString(),
      lastUpdated: item.updatedAt.toISOString(),
      content: toItemContent(item),
      editBlockedReason: item.questionItem
        ? null
        : 'Edit drafts and questions under review in the Review queue.',
      allowedStatuses: moves.allowed,
      statusNote: moves.note,
      deleteBlockedReason: item.questionItem
        ? deleteBlockedReason('published', {
            responses: item._count.responses,
            mockExamUses: item._count.mockExamItems,
          })
        : null,
    };
  }

  /**
   * @description Moves an item to another status, following `statusMovesFor`. Draft ↔ Under
   * review only flips the `QuestionDraft` marker's status. Under review → Published is an
   * approval: in one transaction the `QuestionDraft` marker is deleted and a `QuestionItem`
   * marker is attached to the same `Question` row instead — the id never changes (unlike the old
   * `practiceItem`/`itemDraft` split), so AI drafts only ever go live through this one promotion
   * path (design rule #3).
   * @param id - The item's id.
   * @param next - The status to move it to.
   */
  async updateItemStatus(
    id: string,
    next: ContentBankStatus,
    actorId: string,
  ): Promise<ContentBankStatusChange> {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: {
        topic: { select: { name: true } },
        questionItem: { select: { id: true } },
        questionDraft: { select: { status: true, submittedById: true, lastEditedById: true } },
      },
    });
    if (!question || (!question.questionItem && !question.questionDraft)) {
      throw new NotFoundException('Question not found');
    }
    if (question.questionItem) {
      throw new ConflictException(
        "Published questions can't be moved back, because students may already have answered them.",
      );
    }

    const draft = question.questionDraft!;
    const from = draftStatus(draft.status);
    const change = {
      id,
      from,
      status: next,
      question: question.questionText,
      topicName: question.topic.name,
      authorId: draft.submittedById,
    };
    if (from === next) return change;
    const moves = statusMovesFor(from);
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
      await this.prisma.questionDraft.update({ where: { id }, data: draftStatusData(next) });
      return change;
    }

    const selfApproval = selfApprovalBlockedReason(draft, actorId);
    if (selfApproval) throw new ForbiddenException(selfApproval);
    await this.prisma.$transaction([
      this.prisma.questionDraft.delete({ where: { id } }),
      this.prisma.questionItem.create({ data: { id } }),
    ]);
    return change;
  }

  /**
   * @description Permanently deletes an item. Drafts can always go; a live item only while no
   * student answer or Mock Exam paper references it (`deleteBlockedReason`, also enforced by the
   * database). Returns what was deleted for the other admins' notification.
   * @param id - The item's id.
   */
  async deleteItem(id: string): Promise<DeletedContentBankItem> {
    const question = await this.prisma.question.findUnique({
      where: { id },
      include: {
        topic: { select: { name: true } },
        questionItem: { select: { id: true } },
        questionDraft: { select: { status: true, submittedById: true } },
        simulationExamItem: { select: { id: true } },
        _count: { select: { responses: true, mockExamItems: true } },
      },
    });
    if (!question || (!question.questionItem && !question.questionDraft)) {
      throw new NotFoundException('Question not found');
    }
    if (question.simulationExamItem) {
      throw new ConflictException(
        deleteBlockedReason('draft', {
          responses: 0,
          mockExamUses: 0,
          onSimulationPaper: true,
        }) ?? undefined,
      );
    }

    if (question.questionItem) {
      const blocked = deleteBlockedReason('published', {
        responses: question._count.responses,
        mockExamUses: question._count.mockExamItems,
      });
      if (blocked) throw new ConflictException(blocked);
      try {
        await this.prisma.question.delete({ where: { id } });
      } catch (error) {
        // An answer or Mock Exam paper arrived between the check and the delete (FK Restrict).
        if ((error as { code?: string }).code === 'P2003') {
          throw new ConflictException(
            "Students have already answered this question, so it can't be deleted.",
          );
        }
        throw error;
      }
      return {
        question: question.questionText,
        topicName: question.topic.name,
        status: 'published',
        authorId: null,
      };
    }

    await this.prisma.question.delete({ where: { id } });
    return {
      question: question.questionText,
      topicName: question.topic.name,
      status: draftStatus(question.questionDraft!.status),
      authorId: question.questionDraft!.submittedById,
    };
  }

  /** Every syllabus topic with its published-item count — safe for both the Admin Content
   * Distribution chart and the Student dashboard's available-topics list. */
  async listTopicsWithItemCounts(): Promise<TopicSummary[]> {
    const topics = await this.prisma.topic.findMany({
      orderBy: { id: 'asc' },
      include: {
        _count: { select: { questions: { where: POOL_QUESTION_FILTER } } },
      },
    });
    return topics.map((topic) => ({
      id: topic.id,
      name: topic.name,
      code: topic.code,
      itemCount: topic._count.questions,
    }));
  }

  /** The full Domain → Section → Subsection → Topic tree, for the Admin Content Bank's cascading
   *  selector (see `SyllabusTaxonomyDomain`'s doc comment — an item only ever stores a `topicId`,
   *  Domain/Section/Subsection exist here purely to narrow down to that). */
  async listSyllabusTaxonomy(): Promise<SyllabusTaxonomyDomain[]> {
    const domains = await this.prisma.domain.findMany({
      orderBy: { id: 'asc' },
      include: {
        sections: {
          orderBy: { id: 'asc' },
          include: {
            subsections: {
              orderBy: { id: 'asc' },
              include: { topics: { orderBy: { id: 'asc' } } },
            },
          },
        },
      },
    });

    return domains.map((domain) => ({
      // Domain.id is a plain autoincrement int (schema.prisma's Domain doc comment) — stringified
      // to match every other level of this tree (Section/Subsection/Topic all keep uuid(7) ids),
      // so the Admin selector treats every level's id as an opaque string alike.
      id: String(domain.id),
      name: domain.name,
      sections: domain.sections.map((section) => ({
        id: section.id,
        name: section.name,
        subsections: section.subsections.map((subsection) => ({
          id: subsection.id,
          name: subsection.name,
          topics: subsection.topics.map((topic) => ({
            id: topic.id,
            name: topic.name,
          })),
        })),
      })),
    }));
  }

  /** Summary counts for the Admin dashboard's Total Questions / Awaiting Review KPI cards. */
  async getContentStats(): Promise<ContentStats> {
    const [totalPublished, totalPendingReview] = await Promise.all([
      this.prisma.question.count({ where: POOL_QUESTION_FILTER }),
      this.prisma.questionDraft.count({ where: { status: ReviewStatus.PENDING } }),
    ]);
    return { totalPublished, totalPendingReview };
  }

  /** Drafts still awaiting review and when the newest was created — the admin's review-queue
   *  notification. */
  async getPendingReviewSummary(): Promise<PendingReviewSummary> {
    const [count, newest] = await Promise.all([
      this.prisma.questionDraft.count({ where: { status: ReviewStatus.PENDING } }),
      this.prisma.questionDraft.findFirst({
        where: { status: ReviewStatus.PENDING },
        orderBy: { question: { createdAt: 'desc' } },
        select: { question: { select: { createdAt: true } } },
      }),
    ]);
    return { count, latestSubmittedAt: newest?.question.createdAt ?? null };
  }

  /** Items published since `since`, with their TOPCIT subject (Domain code) — the "new practice
   *  items" notifications. Capped: only per-day and per-subject counts are shown. */
  async listItemsCreatedSince(since: Date): Promise<CreatedItemEvent[]> {
    const items = await this.prisma.question.findMany({
      where: { ...POOL_QUESTION_FILTER, createdAt: { gte: since } },
      orderBy: { createdAt: 'desc' },
      take: 5000,
      select: { createdAt: true, domain: { select: { code: true } } },
    });
    return items.map((item) => ({
      createdAt: item.createdAt,
      areaCode: item.domain.code,
    }));
  }

  /** Most-recently-updated review-queue events, for the Admin dashboard's Recent Activity feed. */
  async getRecentDraftEvents(limit: number): Promise<DraftActivityEvent[]> {
    const drafts = await this.prisma.questionDraft.findMany({
      orderBy: { question: { updatedAt: 'desc' } },
      take: limit,
      include: { question: { include: { topic: true } } },
    });
    return drafts.map((draft) => ({
      id: draft.id,
      topicName: draft.question.topic.name,
      status: draft.status,
      createdAt: draft.question.createdAt,
      updatedAt: draft.question.updatedAt,
    }));
  }

  /**
   * @description Lists Content Bank rows for the Admin table — published questions plus those
   * still in the review workflow, newest change first, one page at a time. Every question's
   * content lives on `Question` whatever its state (see `Question`'s doc comment), so this is one
   * paged query with an exact total: no row is ever out of reach, however large the bank grows.
   */
  async listItems(query: ListItemsQuery): Promise<ListItemsResult> {
    const mappedTypes = query.type?.map((type) => fromContentBankItemType(type));
    const search = query.search?.trim();
    // Postgres has no ILIKE for a `uuid` column, so an id match needs its own cast-to-text query
    // first; the ids it finds are OR'd in below alongside the question-text/topic match.
    const idMatches = search
      ? await this.prisma.$queryRaw<Array<{ id: string }>>`
          SELECT id FROM questions WHERE id::text ILIKE ${`%${search}%`}`
      : [];
    const where: Prisma.QuestionWhereInput = {
      AND: [
        listStatusFilter(query.status),
        ...(search
          ? [
              {
                OR: [
                  { questionText: { contains: search, mode: 'insensitive' as const } },
                  { topic: { name: { contains: search, mode: 'insensitive' as const } } },
                  ...(idMatches.length ? [{ id: { in: idMatches.map((row) => row.id) } }] : []),
                ],
              },
            ]
          : []),
      ],
      ...(query.topic?.length ? { topic: { name: { in: query.topic } } } : {}),
      ...(query.domain?.length ? { domainId: { in: query.domain } } : {}),
      ...(mappedTypes?.length ? { type: { in: mappedTypes } } : {}),
      ...(query.practicalKind
        ? { practicalKind: query.practicalKind === 'any' ? { not: null } : query.practicalKind }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.question.findMany({
        where,
        include: {
          topic: { select: { name: true } },
          questionItem: { select: { id: true } },
          questionDraft: { select: { status: true } },
        },
        // `id` breaks ties so a row can't appear on two pages (or none) when values match.
        orderBy: [listOrderBy(query.sortBy, query.sortDir), { id: 'desc' }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.question.count({ where }),
    ]);

    return {
      items: rows.map((row) => ({
        id: row.id,
        question: row.questionText,
        topic: row.topic.name,
        type: toContentBankItemType(row.type),
        status: row.questionItem ? 'published' : draftStatus(row.questionDraft!.status),
        ...(row.practicalKind ? { practicalKind: row.practicalKind } : {}),
        lastUpdated: row.updatedAt.toISOString(),
      })),
      total,
    };
  }

  /**
   * @description One published item as a student sees it before answering — every answer key
   * stripped (`toStudentItemContent`). Reads `Question` only, never `QuestionDraft`, so unapproved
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
    const rows = await this.prisma.question.findMany({
      where: { id: { in: itemIds }, ...PUBLISHED_QUESTION_FILTER },
      include: {
        topic: true,
        mcqOption: true,
        modelAnswer: true,
        contextBlock: { include: { image: true } },
        domain: { select: { code: true, name: true } },
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return itemIds.flatMap((itemId) => {
      const item = byId.get(itemId);
      if (!item) return [];
      // One corrupt bank row (e.g. a Critical Thinking item with no model answer) must not take
      // the whole session or exam down with it — leave it out and say so in the log.
      let content: ReturnType<typeof readGradableContent>;
      try {
        content = readGradableContent(item);
      } catch (error) {
        this.logger.warn(
          `Skipping question ${item.id}: ${error instanceof Error ? error.message : 'malformed content'}`,
        );
        return [];
      }
      return [
        {
          id: item.id,
          topicId: item.topicId,
          topicName: item.topic.name,
          domainCode: item.domain.code,
          domainName: item.domain.name,
          question: item.questionText,
          context: toPracticeItemContext(item.contextBlock),
          maxPoints: maxPointsFor(content),
          content: toStudentItemContent(content),
        },
      ];
    });
  }

  /**
   * @description Every Topic flattened in official syllabus order (Domain → Section → Subsection
   * → Topic, each by `id` — a `uuid(7)` id is itself time-ordered, so sorting by it approximates
   * insertion/seed order now that `displayOrder` is gone from the schema), with its Domain and
   * published-item count. The Study Roadmap's ranking input and tie-breaker.
   */
  async listSyllabusTopicsInOrder(): Promise<SyllabusTopicEntry[]> {
    const domains = await this.prisma.domain.findMany({
      orderBy: { id: 'asc' },
      include: {
        sections: {
          orderBy: { id: 'asc' },
          include: {
            subsections: {
              orderBy: { id: 'asc' },
              include: {
                topics: {
                  orderBy: { id: 'asc' },
                  include: {
                    _count: { select: { questions: { where: POOL_QUESTION_FILTER } } },
                  },
                },
              },
            },
          },
        },
      },
    });

    const entries: SyllabusTopicEntry[] = [];
    for (const domain of domains) {
      for (const section of domain.sections) {
        for (const subsection of section.subsections) {
          for (const topic of subsection.topics) {
            entries.push({
              id: topic.id,
              name: topic.name,
              topicCode: topic.code,
              syllabusOrder: entries.length,
              areaCode: domain.code,
              areaName: domain.name,
              sectionId: section.id,
              sectionName: section.name,
              sectionCode: section.code,
              subsectionName: subsection.name,
              itemCount: topic._count.questions,
            });
          }
        }
      }
    }
    return entries;
  }

  /** One published item, Library-safe (no answer key) — see `RawLibraryTopic`. */
  async listLibraryTopics(): Promise<RawLibraryTopic[]> {
    const domains = await this.prisma.domain.findMany({
      orderBy: { id: 'asc' },
      include: {
        sections: {
          orderBy: { id: 'asc' },
          include: {
            subsections: {
              orderBy: { id: 'asc' },
              include: {
                topics: {
                  orderBy: { id: 'asc' },
                  include: {
                    questions: {
                      where: POOL_QUESTION_FILTER,
                      orderBy: { createdAt: 'asc' },
                      select: { id: true, type: true, questionText: true, createdAt: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    const entries: RawLibraryTopic[] = [];
    for (const domain of domains) {
      for (const section of domain.sections) {
        for (const subsection of section.subsections) {
          for (const topic of subsection.topics) {
            entries.push({
              topicId: topic.id,
              topicName: topic.name,
              topicCode: topic.code,
              sectionId: section.id,
              sectionName: section.name,
              sectionCode: section.code,
              sectionDescription: section.description,
              areaCode: domain.code,
              areaName: domain.name,
              subsectionDescription: subsection.description,
              items: topic.questions.map((item) => ({
                id: item.id,
                type: toContentBankItemType(item.type),
                question: item.questionText,
                createdAt: item.createdAt,
              })),
            });
          }
        }
      }
    }
    return entries;
  }

  /** One page of a single Topic's published, Library-safe items — the Subtopic card's question
   *  list fetches this a page at a time instead of `listLibraryTopics` embedding every item for
   *  every Topic up front. Same order (`createdAt: 'asc'`) as `listLibraryTopics` uses, so a
   *  page's items slot into the same absolute numbering the student already sees when browsing. */
  async listTopicQuestions(
    topicId: string,
    page: number,
    pageSize: number,
  ): Promise<RawLibraryTopicQuestionsPage> {
    const where: Prisma.QuestionWhereInput = { topicId, ...POOL_QUESTION_FILTER };
    const [topic, rows, total] = await Promise.all([
      this.prisma.topic.findUniqueOrThrow({ where: { id: topicId }, select: { code: true } }),
      this.prisma.question.findMany({
        where,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        select: { id: true, type: true, questionText: true, createdAt: true },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.question.count({ where }),
    ]);

    return {
      topicCode: topic.code,
      items: rows.map((item) => ({
        id: item.id,
        type: toContentBankItemType(item.type),
        question: item.questionText,
        createdAt: item.createdAt,
      })),
      total,
    };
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
    const items = await this.prisma.question.findMany({
      where: { id: { in: itemIds }, ...PUBLISHED_QUESTION_FILTER },
      include: {
        mcqOption: true,
        modelAnswer: true,
        contextBlock: { include: { image: true } },
      },
    });
    return items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      type: item.type,
      question: item.questionText,
      aiExplanationText: item.aiExplanationText,
      context: toPracticeItemContext(item.contextBlock),
      content: readGradableContent(item),
    }));
  }

  /** Every published item's id, topic, type, and TOPCIT subject (Domain code) — the Mock Exam
   *  paper's assembly pool. No content, so it stays cheap at the full bank's size. */
  async listMockExamCandidates(): Promise<MockExamCandidate[]> {
    const items = await this.prisma.question.findMany({
      where: POOL_QUESTION_FILTER,
      select: {
        id: true,
        topicId: true,
        type: true,
        practicalKind: true,
        modelAnswer: { select: { modelText: true } },
        domain: { select: { code: true } },
      },
    });
    return items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      type: item.type,
      subjectCode: item.domain.code,
      codeBlank: isCodeBlankItem(item.practicalKind, item.modelAnswer?.modelText),
    }));
  }

  /**
   * @description Published-item counts per topic plus the whole bank's item/point totals, for the
   * Study Plan. Only Critical-Thinking rows' `criticalThinkingScore` is variable; every other
   * type's points are fixed per type, so a grouped count is enough for them.
   */
  async getContentBankTotals(): Promise<ContentBankTotals> {
    const [grouped, variableScoreItems] = await Promise.all([
      this.prisma.question.groupBy({
        by: ['topicId', 'type'],
        where: POOL_QUESTION_FILTER,
        _count: { _all: true },
      }),
      this.prisma.question.findMany({
        where: { ...POOL_QUESTION_FILTER, type: QuestionType.CRITICAL_THINKING },
        select: { criticalThinkingScore: true },
      }),
    ]);

    const itemCountByTopicId = new Map<string, number>();
    let totalItems = 0;
    let totalPoints = 0;
    for (const row of grouped) {
      const count = row._count._all;
      itemCountByTopicId.set(row.topicId, (itemCountByTopicId.get(row.topicId) ?? 0) + count);
      totalItems += count;
      if (row.type !== QuestionType.CRITICAL_THINKING) {
        totalPoints += FIXED_POINTS_BY_TYPE[row.type] * count;
      }
    }
    for (const item of variableScoreItems) {
      totalPoints += item.criticalThinkingScore ?? 0;
    }

    return { itemCountByTopicId, totalItems, totalPoints };
  }
}
