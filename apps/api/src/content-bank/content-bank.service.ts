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
  PUBLISHED_QUESTION_FILTER,
  QuestionType,
  ReviewStatus,
  type Prisma,
} from '@topsprep/db';
import {
  CRITICAL_THINKING_SCORE_TIERS,
  DESCRIPTIVE_POINTS,
  isDiagramKind,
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
  type PracticalKindValue,
  type PracticeItemContext,
  type ShortAnswerContentData,
  type SyllabusTaxonomyDomain,
} from '@topsprep/types';
import { parseDrawioXml } from './grading/drawio.util.js';
import { PrismaService } from '../prisma/index.js';
import {
  CONTENT_BANK_STATUS_LABEL,
  deleteBlockedReason,
  statusMovesFor,
} from './content-bank-rules.util.js';
import type { GradableItem } from './grading/grading.service.js';
import {
  countSubQuestionParts,
  maxPointsFor,
  readGradableContent,
  splitModelAnswerParts,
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
  topic?: string;
  type?: ContentBankItemType;
  status?: ContentBankStatus;
  /** A specific practical kind, or `any` for every practical question. */
  practicalKind?: PracticalKindValue | 'any';
}

interface ListItemsResult {
  items: ContentBankItem[];
  total: number;
}

/** Upper bound on the Review queue's list (every question not yet published). */
const MAX_REVIEW_DRAFTS = 1000;

/**
 * Hand-rolled runtime check for `shortAnswer` — see `CreateContentBankItemDto`'s doc comment for
 * why this isn't a class-validator nested DTO tree. Deliberately structural/shallow (right shape,
 * right primitive types) — this exists to reject garbage, not to re-validate a trusted admin's
 * already-checked form. Identification style only now — one accepted answer per blank already
 * named in the question text.
 */
function assertValidShortAnswerContentData(
  value: unknown,
): asserts value is ShortAnswerContentData {
  const invalid = (): never => {
    throw new BadRequestException('Invalid shortAnswer content');
  };
  if (!value || typeof value !== 'object') invalid();
  const record = value as Record<string, unknown>;

  if (
    !Array.isArray(record.answers) ||
    record.answers.length === 0 ||
    record.answers.some((answer) => typeof answer !== 'string' || !answer.trim())
  ) {
    invalid();
  }
}

/** Hand-rolled runtime check for `description`/`criticalThinking` — same reasoning as
 *  `assertValidShortAnswerContentData`. No leniency pick anymore (removed; a redesigned rubric is
 *  deferred, see `TO-RESOLVE.md`). */
function assertValidModelAnswerContentData(
  value: unknown,
): asserts value is { modelAnswerText: string } {
  const invalid = (): never => {
    throw new BadRequestException('Invalid content: expected a modelAnswerText');
  };
  if (!value || typeof value !== 'object') invalid();
  const record = value as Record<string, unknown>;
  if (typeof record.modelAnswerText !== 'string' || !record.modelAnswerText.trim()) invalid();
}

/** Hand-rolled runtime check for an item's shared `context` block — any item type may set one. */
function assertValidContext(value: unknown): asserts value is PracticeItemContext | null {
  if (value === null || value === undefined) return;
  const invalid = (): never => {
    throw new BadRequestException('Invalid context block');
  };
  if (typeof value !== 'object') invalid();
  const record = value as Record<string, unknown>;
  if (record.type === 'text') {
    if (typeof record.markdown !== 'string' || !record.markdown.trim()) invalid();
    return;
  }
  if (record.type === 'image') {
    // A site path (the Student app's `/question-images/…`) or an https URL — nothing else is a
    // safe `<img src>`. Alt text is required: it's what shows when the image doesn't load.
    if (typeof record.imageUrl !== 'string' || !/^(\/[^/]|https:\/\/)/.test(record.imageUrl)) {
      invalid();
    }
    if (typeof record.altText !== 'string' || !record.altText.trim()) invalid();
    return;
  }
  invalid();
}

/** How a question points at its context block — every context-backed item in
 *  `Pebble_Question_Bank.xlsx` says "the [Context]" in its question text. */
const CONTEXT_REFERENCE = '[Context]';

/** A context block and a "[Context]" mention in the question text come together or not at all —
 *  otherwise the student either sees a block nothing refers to, or is pointed at one that isn't
 *  there. */
function assertContextReference(question: string, context: PracticeItemContext | null): void {
  const mentionsContext = question.includes(CONTEXT_REFERENCE);
  if (context && !mentionsContext) {
    throw new BadRequestException(
      `A question with a context block must refer to it as "${CONTEXT_REFERENCE}" in the question text`,
    );
  }
  if (!context && mentionsContext) {
    throw new BadRequestException(
      `The question refers to "${CONTEXT_REFERENCE}" but has no context block`,
    );
  }
}

/**
 * @description `ModelAnswer.modelText` for a Description/Critical Thinking item: one entry per
 * sub-question. A question with a `///SUBQUESTIONS` block of N parts needs its model answer
 * written as N parts labelled "Question 1:" … "Question N:" (the shape `readGradableContent`
 * joins them back into); a single-part question stores its model answer whole.
 */
function buildModelText(question: string, modelAnswerText: string): string[] {
  const partCount = countSubQuestionParts(question);
  if (partCount <= 1) return [modelAnswerText];
  const parts = splitModelAnswerParts(modelAnswerText, partCount);
  if (!parts) {
    throw new BadRequestException(
      `The question has ${partCount} sub-questions, so the model answer needs ${partCount} parts labelled "Question 1:" to "Question ${partCount}:"`,
    );
  }
  return parts;
}

function isValidCriticalThinkingScore(value: unknown): value is number {
  return (
    typeof value === 'number' &&
    (CRITICAL_THINKING_SCORE_TIERS as readonly number[]).includes(value)
  );
}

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

/** Smallest model diagram that can grade anything: two labelled shapes. */
const MIN_MODEL_DIAGRAM_LABELLED_SHAPES = 2;

/**
 * @description Child rows for a Practical Playground item (a critical-thinking question with a
 * `practicalKind`). A `CODE` item's model code is its single `modelText` entry and takes no
 * diagram; a diagram item keeps its model draw.io XML in `modelDiagramXml`, which must hold at
 * least two labelled shapes or there is nothing to compare an answer against. Sub-question
 * splitting does not apply to practical items.
 */
function buildPracticalChildCreates(
  input: CreateContentBankItemInput,
  practicalKind: PracticalKindValue,
  contextBlock: Prisma.ContextBlockCreateWithoutQuestionInput | undefined,
): ChildCreates {
  if (!isValidCriticalThinkingScore(input.criticalThinkingScore)) {
    throw new BadRequestException(
      `criticalThinkingScore must be one of ${CRITICAL_THINKING_SCORE_TIERS.join(', ')}`,
    );
  }
  if (input.criticalThinking) assertValidModelAnswerContentData(input.criticalThinking);
  const modelText = input.criticalThinking ? [input.criticalThinking.modelAnswerText] : [];

  if (!isDiagramKind(practicalKind)) {
    if (input.modelDiagramXml !== undefined) {
      throw new BadRequestException('A code item cannot have a modelDiagramXml');
    }
    if (modelText.length === 0) {
      throw new BadRequestException('A code item needs its model code in criticalThinking');
    }
    return {
      modelAnswer: { modelText },
      practicalKind,
      contextBlock,
      criticalThinkingScore: input.criticalThinkingScore,
    };
  }

  const xml = input.modelDiagramXml;
  if (typeof xml !== 'string' || !xml.trim()) {
    throw new BadRequestException('A diagram item needs a modelDiagramXml');
  }
  const labelled = parseDrawioXml(xml).nodes.filter((node) => node.label.trim().length > 0);
  if (labelled.length < MIN_MODEL_DIAGRAM_LABELLED_SHAPES) {
    throw new BadRequestException(
      `The model diagram needs at least ${MIN_MODEL_DIAGRAM_LABELLED_SHAPES} labelled shapes`,
    );
  }
  return {
    modelAnswer: { modelText, modelDiagramXml: xml },
    practicalKind,
    contextBlock,
    criticalThinkingScore: input.criticalThinkingScore,
  };
}

/** Builds the type-specific child rows from a create request's type-specific fields — mirrors
 *  exactly what each `AddQuestionModal` branch sends. Throws `BadRequestException` on a
 *  missing/malformed payload for the chosen `type` rather than silently persisting an incomplete
 *  item. */
function buildChildCreates(input: CreateContentBankItemInput): ChildCreates {
  const contextBlock = buildContextBlockCreate(input.context ?? null);
  assertContextReference(input.question, input.context ?? null);
  if (
    (input.practicalKind || input.modelDiagramXml !== undefined) &&
    input.type !== 'critical-thinking'
  ) {
    throw new BadRequestException(
      'practicalKind and modelDiagramXml are only valid on critical-thinking items',
    );
  }

  switch (input.type) {
    case 'multiple-choice': {
      if (!input.options || input.options.length < 2 || !input.correctAnswer) {
        throw new BadRequestException(
          'Multiple-choice items need at least 2 options and a correctAnswer',
        );
      }
      return {
        mcqOption: { options: input.options, correctAnswer: [input.correctAnswer] },
        contextBlock,
        criticalThinkingScore: null,
      };
    }
    case 'short-answer': {
      if (!input.shortAnswer) {
        throw new BadRequestException('Short-answer items need shortAnswer content');
      }
      assertValidShortAnswerContentData(input.shortAnswer);
      return {
        mcqOption: { options: [], correctAnswer: input.shortAnswer.answers },
        contextBlock,
        criticalThinkingScore: null,
      };
    }
    case 'description': {
      if (!input.description) {
        throw new BadRequestException('Description items need description content');
      }
      assertValidModelAnswerContentData(input.description);
      return {
        modelAnswer: {
          modelText: buildModelText(input.question, input.description.modelAnswerText),
        },
        contextBlock,
        criticalThinkingScore: null,
      };
    }
    case 'critical-thinking': {
      if (input.practicalKind) {
        return buildPracticalChildCreates(input, input.practicalKind, contextBlock);
      }
      if (input.modelDiagramXml !== undefined) {
        throw new BadRequestException('modelDiagramXml is only valid with a diagram practicalKind');
      }
      if (!input.criticalThinking) {
        throw new BadRequestException('Critical-thinking items need criticalThinking content');
      }
      assertValidModelAnswerContentData(input.criticalThinking);
      if (!isValidCriticalThinkingScore(input.criticalThinkingScore)) {
        throw new BadRequestException(
          `criticalThinkingScore must be one of ${CRITICAL_THINKING_SCORE_TIERS.join(', ')}`,
        );
      }
      return {
        modelAnswer: {
          modelText: buildModelText(input.question, input.criticalThinking.modelAnswerText),
        },
        contextBlock,
        criticalThinkingScore: input.criticalThinkingScore,
      };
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
function listStatusFilter(status: ContentBankStatus | undefined): Prisma.QuestionWhereInput {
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

function buildContextBlockCreate(
  context: PracticeItemContext | null,
): Prisma.ContextBlockCreateWithoutQuestionInput | undefined {
  assertValidContext(context);
  if (!context) return undefined;
  if (context.type === 'text') {
    return { contextType: 'TEXTCODE', contextTextcode: context.markdown };
  }
  return {
    contextType: 'IMAGE',
    image: { create: { imagePath: context.imageUrl, altText: context.altText } },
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
   */
  async createItem(
    input: CreateContentBankItemInput,
    authorId: string,
  ): Promise<CreatedContentBankItem> {
    const { topic, domainId } = await this.resolveTopic(input);

    const { mcqOption, modelAnswer, contextBlock, criticalThinkingScore, practicalKind } =
      buildChildCreates(input);
    const underReview = input.status === 'under-review';

    const created = await this.prisma.question.create({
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
   * it. The type-specific child rows are deleted and recreated in one transaction, since the type
   * itself may change. Published questions can't be edited: students may already have answered
   * them.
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
        "Published questions can't be edited, because students may already have answered them.",
      );
    }
    if (!existing?.questionDraft || existing.questionDraft.status === ReviewStatus.APPROVED) {
      throw new NotFoundException('This question is no longer in the review queue.');
    }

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
          questionDraft: { update: { lastEditedBy: { connect: { id: editorId } } } },
        },
      }),
    ]);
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
      topic: { code: item.topic.code, name: item.topic.name },
      moduleCode: item.domain.code,
      createdAt: item.createdAt.toISOString(),
      lastUpdated: item.updatedAt.toISOString(),
      content: toItemContent(item),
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
        _count: { select: { responses: true, mockExamItems: true } },
      },
    });
    if (!question || (!question.questionItem && !question.questionDraft)) {
      throw new NotFoundException('Question not found');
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
        _count: { select: { questions: { where: PUBLISHED_QUESTION_FILTER } } },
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
      this.prisma.question.count({ where: PUBLISHED_QUESTION_FILTER }),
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
      where: { ...PUBLISHED_QUESTION_FILTER, createdAt: { gte: since } },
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
    const mappedType = query.type ? fromContentBankItemType(query.type) : undefined;
    const where: Prisma.QuestionWhereInput = {
      ...listStatusFilter(query.status),
      ...(query.topic ? { topic: { name: query.topic } } : {}),
      ...(mappedType ? { type: mappedType } : {}),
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
        // `id` breaks ties so a row can't appear on two pages (or none) when timestamps match.
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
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
                    _count: { select: { questions: { where: PUBLISHED_QUESTION_FILTER } } },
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
                      where: PUBLISHED_QUESTION_FILTER,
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
      where: PUBLISHED_QUESTION_FILTER,
      select: { id: true, topicId: true, type: true, domain: { select: { code: true } } },
    });
    return items.map((item) => ({
      id: item.id,
      topicId: item.topicId,
      type: item.type,
      subjectCode: item.domain.code,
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
        where: PUBLISHED_QUESTION_FILTER,
        _count: { _all: true },
      }),
      this.prisma.question.findMany({
        where: { ...PUBLISHED_QUESTION_FILTER, type: QuestionType.CRITICAL_THINKING },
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
