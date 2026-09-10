import { Injectable } from '@nestjs/common';
import { ItemType, ReviewStatus, type Prisma } from '@topsprep/db';
import type {
  ContentBankDifficulty,
  ContentBankItem,
  ContentBankItemType,
  ContentBankStatus,
} from '@topsprep/types';
import { PrismaService } from '../prisma/index.js';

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

// Item-authoring hasn't settled on a formal JSON schema for `PracticeItem.payload` /
// `ItemDraft.payload` yet — DATA-MODEL.md only describes it informally ("MCQ options/correct
// index, coding prompt/language, diagram reference"). This reads the first plausible
// display-text key it finds rather than assuming one; revisit once a typed payload shape exists.
const QUESTION_TEXT_KEYS = ['question', 'prompt', 'stem', 'title'] as const;

function extractQuestionText(payload: Prisma.JsonValue): string {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    const record = payload as Record<string, unknown>;
    for (const key of QUESTION_TEXT_KEYS) {
      const value = record[key];
      if (typeof value === 'string' && value.trim().length > 0) return value;
    }
  }
  return '(no question text set)';
}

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

// Schema's `ItemType` (MCQ/CODING/DIAGRAM) has no `short-answer` member, but the frontend's
// `ContentBankItemType` does — a real mismatch between the Content Bank filter options and the
// shipped schema, not something to paper over here. `undefined` means "no schema type matches".
function fromContentBankItemType(type: ContentBankItemType): ItemType | undefined {
  switch (type) {
    case 'multiple-choice':
      return ItemType.MCQ;
    case 'coding':
      return ItemType.CODING;
    case 'diagramming':
      return ItemType.DIAGRAM;
    case 'short-answer':
      return undefined;
  }
}

function toContentBankItemType(type: ItemType): ContentBankItemType {
  switch (type) {
    case ItemType.MCQ:
      return 'multiple-choice';
    case ItemType.CODING:
      return 'coding';
    case ItemType.DIAGRAM:
      return 'diagramming';
  }
}

@Injectable()
export class ContentBankService {
  constructor(private readonly prisma: PrismaService) {}

  getModuleStatus(): ModuleStatus {
    return { module: 'content-bank', ready: true };
  }

  /** Every syllabus topic with its published-item count — safe for both the Admin Content
   * Distribution chart and the Student dashboard's available-topics list. */
  async listTopicsWithItemCounts(): Promise<TopicSummary[]> {
    const topics = await this.prisma.syllabusTopic.findMany({
      orderBy: { displayOrder: 'asc' },
      include: { domain: true, _count: { select: { practiceItems: true } } },
    });
    return topics.map((topic) => ({
      id: topic.id,
      code: topic.code,
      name: topic.name,
      domainCode: topic.domain.code,
      domainName: topic.domain.name,
      itemCount: topic._count.practiceItems,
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
    // Requested a type with no schema equivalent (see `fromContentBankItemType`) — nothing can
    // ever match, so skip both queries rather than silently ignoring the filter.
    if (query.type === 'short-answer') return { items: [], total: 0 };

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
        question: extractQuestionText(item.payload),
        topic: item.topic.name,
        type: toContentBankItemType(item.type),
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
        question: extractQuestionText(draft.payload),
        topic: draft.topic.name,
        type: toContentBankItemType(draft.type),
        difficulty: toContentBankDifficulty(draft.difficulty),
        status: draft.status === ReviewStatus.REJECTED ? 'draft' : 'under-review',
        lastUpdated: draft.updatedAt.toISOString(),
      })),
      count,
    };
  }
}
