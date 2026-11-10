import { ConflictException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { QuestionActivityKind, ReviewStatus, type Prisma } from '@topsprep/db';
import {
  QUESTION_BANK_ACTIVITY_KINDS,
  type ContentBankStatus,
  type CreateContentBankItemInput,
  type QuestionBankActivityEvent,
  type QuestionBankActivityKind,
  type QuestionBankActivityPage,
  type QuestionBankActivityQuery,
  type QuestionBankActivitySummary,
  type ReviewActionPermission,
  type ReviewPerson,
  type ReviewQueueItem,
  type ReviewQueueListResponse,
  type ReviewQueueView,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService, type ReviewDraftRecord } from '../content-bank/index.js';
import { PrismaService } from '../prisma/index.js';
import { startOfStudyWeek, toStudyDayKey } from '../progress-sync/index.js';
import {
  isInReviewQueueView,
  reviewPermissionsFor,
  toReviewQueueStatus,
  type ReviewPermissionSubject,
} from './review-permissions.util.js';

/** Longest question quote kept in the activity history. */
const ACTIVITY_EXCERPT_LENGTH = 120;
const DEFAULT_ACTIVITY_PAGE_SIZE = 10;
const MS_PER_DAY = 24 * 60 * 60 * 1000;
/** Shown for someone whose account no longer exists. */
const UNKNOWN_PERSON_NAME = 'Former admin';

const REVIEW_QUEUE_VIEWS: ReviewQueueView[] = ['to-review', 'mine', 'rejected'];

const KIND_TO_DB: Record<QuestionBankActivityKind, QuestionActivityKind> = {
  added: QuestionActivityKind.ADDED,
  imported: QuestionActivityKind.IMPORTED,
  edited: QuestionActivityKind.EDITED,
  submitted: QuestionActivityKind.SUBMITTED,
  approved: QuestionActivityKind.APPROVED,
  rejected: QuestionActivityKind.REJECTED,
  'moved-to-draft': QuestionActivityKind.MOVED_TO_DRAFT,
  deleted: QuestionActivityKind.DELETED,
};

const KIND_FROM_DB = Object.fromEntries(
  Object.entries(KIND_TO_DB).map(([kind, dbKind]) => [dbKind, kind]),
) as Record<QuestionActivityKind, QuestionBankActivityKind>;

/** One line for the activity history. See `ReviewQueueService.recordActivity`. */
export interface QuestionActivityEntry {
  kind: QuestionBankActivityKind;
  actorId: string;
  /** `null` once the question no longer exists (deleted) or for an import. */
  questionId: string | null;
  questionAuthorId: string | null;
  /** The full question text; it's shortened before it's stored. `null` for an import. */
  question: string | null;
  topicName: string | null;
  /** 1, or the number of questions in an import. */
  count?: number;
  reason?: string | null;
}

/** What a review action was about, for the other admins' notification. */
export interface ReviewActionSubject {
  question: string;
  topicName: string;
  from: ContentBankStatus;
}

function excerpt(question: string): string {
  const flat = question.replace(/\s+/g, ' ').trim();
  return flat.length <= ACTIVITY_EXCERPT_LENGTH
    ? flat
    : `${flat.slice(0, ACTIVITY_EXCERPT_LENGTH - 1).trimEnd()}…`;
}

function toActivityData(entry: QuestionActivityEntry): Prisma.QuestionActivityUncheckedCreateInput {
  return {
    kind: KIND_TO_DB[entry.kind],
    actorId: entry.actorId,
    questionId: entry.questionId,
    questionAuthorId: entry.questionAuthorId,
    questionExcerpt: entry.question === null ? null : excerpt(entry.question),
    topicName: entry.topicName,
    count: entry.count ?? 1,
    reason: entry.reason ?? null,
  };
}

function toSubject(draft: ReviewDraftRecord): ReviewPermissionSubject {
  return {
    status: toReviewQueueStatus(draft.reviewStatus, draft.rejectionReason),
    submittedById: draft.submittedById,
    lastEditedById: draft.lastEditedById,
  };
}

/** Throws with the rule's own reason, so the page can show why. */
function ensureAllowed(permission: ReviewActionPermission): void {
  if (!permission.allowed) {
    throw new ForbiddenException(permission.reason ?? "You can't do that with this question.");
  }
}

const CHANGED_MEANWHILE = 'Someone else changed this question just now. Reload and try again.';

/**
 * @description The Review queue: questions on their way to going live, and the question bank's
 * activity history. Every question goes live only through `approve` (or the Content Bank's
 * equivalent status move) — never automatically, AI-drafted ones included (design rule #3) — and
 * never by its author or its last editor. Each write re-checks the question's status in the same
 * statement that changes it, so two admins acting at once can't both succeed.
 */
@Injectable()
export class ReviewQueueService {
  private readonly logger = new Logger(ReviewQueueService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly contentBank: ContentBankService,
    private readonly authService: AuthService,
  ) {}

  /**
   * @description One of the queue's lists for `viewerId`, plus every list's count. To review is
   * first come, first served; the other lists show the latest change first.
   */
  async list(view: ReviewQueueView, viewerId: string): Promise<ReviewQueueListResponse> {
    const drafts = await this.contentBank.listReviewDrafts();
    const withSubjects = drafts.map((draft) => ({ draft, subject: toSubject(draft) }));
    const counts = Object.fromEntries(
      REVIEW_QUEUE_VIEWS.map((entry) => [
        entry,
        withSubjects.filter(({ subject }) => isInReviewQueueView(entry, subject, viewerId)).length,
      ]),
    ) as Record<ReviewQueueView, number>;

    const listed = withSubjects.filter(({ subject }) =>
      isInReviewQueueView(view, subject, viewerId),
    );
    listed.sort((a, b) =>
      view === 'to-review'
        ? submittedAt(a.draft).getTime() - submittedAt(b.draft).getTime()
        : b.draft.updatedAt.getTime() - a.draft.updatedAt.getTime(),
    );

    const names = await this.authService.findDisplayNamesByIds(
      listed.flatMap(({ draft }) =>
        [draft.submittedById, draft.lastEditedById, draft.rejectedById].filter(
          (id): id is string => id !== null,
        ),
      ),
    );
    return {
      items: listed.map(({ draft, subject }) => toQueueItem(draft, subject, names, viewerId)),
      counts,
    };
  }

  /** Under review → Published. The question keeps its id and leaves the queue. */
  async approve(id: string, viewerId: string): Promise<ReviewActionSubject> {
    const draft = await this.contentBank.getReviewDraft(id);
    ensureAllowed(reviewPermissionsFor(toSubject(draft), viewerId).approve);
    await this.prisma.$transaction(async (tx) => {
      const removed = await tx.questionDraft.deleteMany({
        where: {
          id,
          status: ReviewStatus.PENDING,
          submittedById: draft.submittedById,
          lastEditedById: draft.lastEditedById,
        },
      });
      if (removed.count === 0) throw new ConflictException(CHANGED_MEANWHILE);
      await tx.questionItem.create({ data: { id } });
      await tx.questionActivity.create({
        data: toActivityData(activityFor('approved', viewerId, draft)),
      });
    });
    return { question: draft.question, topicName: draft.topic.name, from: 'under-review' };
  }

  /** Under review → Rejected, with a reason its author sees. */
  async reject(id: string, reason: string, viewerId: string): Promise<ReviewActionSubject> {
    const draft = await this.contentBank.getReviewDraft(id);
    ensureAllowed(reviewPermissionsFor(toSubject(draft), viewerId).reject);
    const trimmed = reason.trim();
    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.questionDraft.updateMany({
        where: { id, status: ReviewStatus.PENDING },
        data: {
          status: ReviewStatus.REJECTED,
          rejectionReason: trimmed,
          rejectedById: viewerId,
          rejectedAt: new Date(),
        },
      });
      if (changed.count === 0) throw new ConflictException(CHANGED_MEANWHILE);
      await tx.questionActivity.create({
        data: toActivityData({ ...activityFor('rejected', viewerId, draft), reason: trimmed }),
      });
    });
    return { question: draft.question, topicName: draft.topic.name, from: 'under-review' };
  }

  /** Draft or Rejected → Under review. Clears an earlier rejection. */
  async submit(id: string, viewerId: string): Promise<ReviewActionSubject> {
    const draft = await this.contentBank.getReviewDraft(id);
    ensureAllowed(reviewPermissionsFor(toSubject(draft), viewerId).submit);
    await this.prisma.$transaction(async (tx) => {
      const changed = await tx.questionDraft.updateMany({
        where: { id, status: draft.reviewStatus },
        data: {
          status: ReviewStatus.PENDING,
          submittedAt: new Date(),
          rejectionReason: null,
          rejectedById: null,
          rejectedAt: null,
        },
      });
      if (changed.count === 0) throw new ConflictException(CHANGED_MEANWHILE);
      await tx.questionActivity.create({
        data: toActivityData(activityFor('submitted', viewerId, draft)),
      });
    });
    return { question: draft.question, topicName: draft.topic.name, from: 'draft' };
  }

  /** New content. The editor becomes the question's last editor, so they can't approve it. */
  async update(id: string, input: CreateContentBankItemInput, viewerId: string): Promise<void> {
    const draft = await this.contentBank.getReviewDraft(id);
    ensureAllowed(reviewPermissionsFor(toSubject(draft), viewerId).edit);
    await this.contentBank.updateDraftContent(id, input, viewerId);
    await this.recordActivity({
      ...activityFor('edited', viewerId, draft),
      question: input.question,
      topicName: input.topic || draft.topic.name,
    });
  }

  /**
   * @description Adds one line to the activity history for a change made elsewhere (the Content
   * Bank's add, import, status move and delete). Best-effort: the change is already saved, so a
   * failure here is logged and never turns the request into an error.
   */
  async recordActivity(entry: QuestionActivityEntry): Promise<void> {
    try {
      await this.prisma.questionActivity.create({ data: toActivityData(entry) });
    } catch (error) {
      this.logger.warn(`Activity (${entry.kind}) not recorded: ${(error as Error).message}`);
    }
  }

  /** This week's numbers (Monday to Sunday, Asia/Manila) and who did what, busiest first. */
  async getActivitySummary(viewerId: string): Promise<QuestionBankActivitySummary> {
    const weekStart = startOfStudyWeek(new Date());
    const events = await this.prisma.questionActivity.findMany({
      where: { occurredAt: { gte: weekStart } },
      select: { kind: true, actorId: true, count: true },
    });

    const counts = Object.fromEntries(
      QUESTION_BANK_ACTIVITY_KINDS.map((kind) => [kind, 0]),
    ) as Record<QuestionBankActivityKind, number>;
    const byPerson = new Map<
      string,
      { added: number; approved: number; rejected: number; edited: number }
    >();
    for (const event of events) {
      const kind = KIND_FROM_DB[event.kind];
      counts[kind] += event.count;
      const tally = byPerson.get(event.actorId) ?? {
        added: 0,
        approved: 0,
        rejected: 0,
        edited: 0,
      };
      if (kind === 'added' || kind === 'imported') tally.added += event.count;
      if (kind === 'approved') tally.approved += 1;
      if (kind === 'rejected') tally.rejected += 1;
      if (kind === 'edited') tally.edited += 1;
      byPerson.set(event.actorId, tally);
    }

    const names = await this.authService.findDisplayNamesByIds([...byPerson.keys()]);
    const total = (tally: { added: number; approved: number; rejected: number; edited: number }) =>
      tally.added + tally.approved + tally.rejected + tally.edited;
    return {
      weekStart: toStudyDayKey(weekStart),
      weekEnd: toStudyDayKey(new Date(weekStart.getTime() + 6 * MS_PER_DAY)),
      counts,
      people: [...byPerson.entries()]
        .map(([id, tally]) => ({ person: toPerson(id, names, viewerId), ...tally }))
        .filter((entry) => total(entry) > 0)
        .sort((a, b) => total(b) - total(a)),
    };
  }

  /**
   * @description The full history, newest first, a page at a time. The cursor is the last row's
   * id: ids are time-ordered (`uuid(7)`), so "older than the cursor" is "id below it".
   */
  async getActivity(
    query: QuestionBankActivityQuery,
    viewerId: string,
  ): Promise<QuestionBankActivityPage> {
    const limit = query.limit ?? DEFAULT_ACTIVITY_PAGE_SIZE;
    const rows = await this.prisma.questionActivity.findMany({
      where: {
        ...(query.kind ? { kind: KIND_TO_DB[query.kind] } : {}),
        ...(query.actorId ? { actorId: query.actorId } : {}),
        ...(query.mine ? { questionAuthorId: viewerId } : {}),
        ...(query.cursor ? { id: { lt: query.cursor } } : {}),
      },
      orderBy: { id: 'desc' },
      take: limit + 1,
    });
    const page = rows.slice(0, limit);
    const names = await this.authService.findDisplayNamesByIds(page.map((row) => row.actorId));
    return {
      items: page.map((row): QuestionBankActivityEvent => ({
        id: row.id,
        kind: KIND_FROM_DB[row.kind],
        actor: toPerson(row.actorId, names, viewerId),
        questionExcerpt: row.questionExcerpt,
        topicName: row.topicName,
        count: row.count,
        reason: row.reason,
        aboutYourQuestion: row.questionAuthorId === viewerId,
        occurredAt: row.occurredAt.toISOString(),
      })),
      nextCursor: rows.length > limit ? (page.at(-1)?.id ?? null) : null,
    };
  }

  /** Every Admin and Admin reviewer, for the history's person filter. */
  async listActivityPeople(viewerId: string): Promise<ReviewPerson[]> {
    const staff = await this.authService.listStaffNames();
    return staff.map((person) => ({ ...person, isYou: person.id === viewerId }));
  }
}

function submittedAt(draft: ReviewDraftRecord): Date {
  return draft.submittedAt ?? draft.createdAt;
}

function activityFor(
  kind: QuestionBankActivityKind,
  actorId: string,
  draft: ReviewDraftRecord,
): QuestionActivityEntry {
  return {
    kind,
    actorId,
    questionId: draft.id,
    questionAuthorId: draft.submittedById,
    question: draft.question,
    topicName: draft.topic.name,
  };
}

function toPerson(id: string, names: Map<string, string>, viewerId: string): ReviewPerson {
  return { id, name: names.get(id) ?? UNKNOWN_PERSON_NAME, isYou: id === viewerId };
}

function toQueueItem(
  draft: ReviewDraftRecord,
  subject: ReviewPermissionSubject,
  names: Map<string, string>,
  viewerId: string,
): ReviewQueueItem {
  return {
    id: draft.id,
    question: draft.question,
    context: draft.context,
    explanation: draft.explanation,
    type: draft.type,
    points: draft.points,
    topic: draft.topic,
    moduleCode: draft.moduleCode,
    status: subject.status,
    submittedBy: draft.submittedById ? toPerson(draft.submittedById, names, viewerId) : null,
    lastEditedBy: draft.lastEditedById ? toPerson(draft.lastEditedById, names, viewerId) : null,
    submittedAt: submittedAt(draft).toISOString(),
    updatedAt: draft.updatedAt.toISOString(),
    rejection:
      subject.status === 'rejected' && draft.rejectionReason
        ? {
            reason: draft.rejectionReason,
            by: draft.rejectedById
              ? toPerson(draft.rejectedById, names, viewerId)
              : { id: '', name: UNKNOWN_PERSON_NAME, isYou: false },
            at: (draft.rejectedAt ?? draft.updatedAt).toISOString(),
          }
        : null,
    content: draft.content,
    actions: reviewPermissionsFor(subject, viewerId),
  };
}
