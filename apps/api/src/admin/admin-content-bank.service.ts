import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { NotificationKind } from '@topsprep/db';
import {
  CONTENT_BANK_IMAGE_CONTENT_TYPES,
  type BulkContentBankResponse,
  type ContentBankImageContentType,
  type ContentBankItem,
  type ContentBankItemDetail,
  type ContentBankStatus,
  type ImportContentBankItemsResponse,
  type UpdateContentBankItemStatusResponse,
  type UploadContentBankImageResponse,
} from '@topsprep/types';
import { AuthService, type AuthenticatedUser } from '../auth/index.js';
import { ContentBankService, PUBLISH_REQUIRES_ADMIN_MESSAGE } from '../content-bank/index.js';
import { NotificationsService } from '../notifications/index.js';
import { ReviewQueueService } from '../review-queue/index.js';
import { StorageService } from '../storage/index.js';
import { contentBankItemsToCsv } from './content-bank-csv.util.js';
import type { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import type { ListContentBankItemsDto } from './dto/list-content-bank-items.dto.js';
import {
  describeQuestionBankEvent,
  type QuestionBankEvent,
  type QuestionBankNoticeSubject,
} from './question-bank-notice.util.js';

/** Most rows one export writes. */
const CONTENT_BANK_EXPORT_MAX_ROWS = 10000;

/** Only an Admin may add a question straight as published — an Admin reviewer's own question
 *  needs a second person's approval, so it starts as a draft or under review. */
function assertMayAuthorWithStatus(actor: AuthenticatedUser, status: ContentBankStatus): void {
  if (status === 'published' && actor.role !== 'ADMIN') {
    throw new ForbiddenException(PUBLISH_REQUIRES_ADMIN_MESSAGE);
  }
}

function isAllowedContentBankImageType(type: string): type is ContentBankImageContentType {
  return (CONTENT_BANK_IMAGE_CONTENT_TYPES as readonly string[]).includes(type);
}

/**
 * @description The Admin Content Bank actions that change the question bank (add, import, view,
 * move status, delete). Each successful change is added to the Review queue's activity history
 * and notifies every *other* Admin and Admin reviewer with a `QUESTION_BANK_ACTIVITY` notification. Both are
 * best-effort: the change has already been saved, so a failure is logged and never turns the
 * request into an error.
 */
@Injectable()
export class AdminContentBankService {
  private readonly logger = new Logger(AdminContentBankService.name);

  constructor(
    private readonly contentBank: ContentBankService,
    private readonly authService: AuthService,
    private readonly notifications: NotificationsService,
    private readonly reviewQueue: ReviewQueueService,
    private readonly storage: StorageService,
  ) {}

  /**
   * @description Uploads a new context-block image's bytes to B2 and returns its public URL,
   * which the Admin app then sets as the question's `imageUrl` — this call alone never touches a
   * `Question` row.
   */
  uploadImage(file: Express.Multer.File | undefined): Promise<UploadContentBankImageResponse> {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    if (!isAllowedContentBankImageType(file.mimetype)) {
      throw new BadRequestException('Choose a PNG, JPEG, WEBP or GIF image');
    }
    return this.storage.uploadContentBankImage(file.buffer, file.mimetype);
  }

  async createItem(input: CreateContentBankItemDto, actor: AuthenticatedUser): Promise<void> {
    assertMayAuthorWithStatus(actor, input.status);
    const created = await this.contentBank.createItem(input, actor.id);
    await this.reviewQueue.recordActivity({
      kind: 'added',
      actorId: actor.id,
      questionId: created.id,
      questionAuthorId: actor.id,
      question: created.question,
      topicName: created.topicName,
    });
    await this.notifyOtherAdmins(actor.id, { kind: 'created', subject: created });
  }

  /**
   * @description Saves each row on its own, so one bad row (e.g. a topic that no longer exists)
   * doesn't drop the rest, then sends one notice for the whole import. A row carrying an
   * `importKey` that matches one of this admin's earlier imports updates that question's content
   * in place instead of creating a duplicate — see `ContentBankService.upsertItem`.
   */
  async importItems(
    items: CreateContentBankItemDto[],
    actor: AuthenticatedUser,
  ): Promise<ImportContentBankItemsResponse> {
    const created: QuestionBankNoticeSubject[] = [];
    const updated: QuestionBankNoticeSubject[] = [];
    const failed: ImportContentBankItemsResponse['failed'] = [];
    for (const [index, item] of items.entries()) {
      try {
        const result = await this.contentBank.upsertItem(item, actor.id, actor.role === 'ADMIN');
        (result.wasCreated ? created : updated).push(result);
      } catch (error) {
        failed.push({ row: index + 1, message: (error as Error).message });
      }
    }
    const subjects = [...created, ...updated];
    if (subjects.length > 0) {
      await this.reviewQueue.recordActivity({
        kind: 'imported',
        actorId: actor.id,
        questionId: null,
        questionAuthorId: actor.id,
        question: null,
        topicName: null,
        count: subjects.length,
      });
      await this.notifyOtherAdmins(actor.id, { kind: 'imported', subjects });
    }
    return { created: created.length, updated: updated.length, failed };
  }

  /** An Admin reviewer may view a question but not move or delete it here (both routes are
   *  Admin-only), so they're offered neither — they approve or reject in the Review queue. */
  async getItem(id: string, viewer: AuthenticatedUser): Promise<ContentBankItemDetail> {
    const detail = await this.contentBank.getItemDetail(id, viewer.id);
    if (viewer.role === 'ADMIN') return detail;
    return {
      ...detail,
      allowedStatuses: [],
      statusNote: 'Admin reviewers approve or reject questions in the Review queue.',
      deleteBlockedReason: 'Only an Admin can delete questions.',
    };
  }

  /**
   * @description Edits a published question in place, for an Admin or Admin reviewer. It stays
   * published, so there is no second approval: the change is recorded in the activity history
   * (with who made it) and the other admins are told.
   */
  async updatePublishedItem(
    id: string,
    input: CreateContentBankItemDto,
    actorId: string,
  ): Promise<void> {
    const edited = await this.contentBank.updatePublishedContent(id, input);
    await this.reviewQueue.recordActivity({
      kind: 'edited',
      actorId,
      questionId: id,
      questionAuthorId: null,
      question: edited.question,
      topicName: edited.topicName,
    });
    await this.notifyOtherAdmins(actorId, {
      kind: 'edited',
      subject: { ...edited, status: 'published' },
    });
  }

  async updateItemStatus(
    id: string,
    status: ContentBankStatus,
    actorId: string,
  ): Promise<UpdateContentBankItemStatusResponse> {
    const change = await this.contentBank.updateItemStatus(id, status, actorId);
    if (change.from !== change.status) {
      await this.reviewQueue.recordActivity({
        kind:
          change.status === 'published'
            ? 'approved'
            : change.status === 'under-review'
              ? 'submitted'
              : 'moved-to-draft',
        actorId,
        questionId: change.id,
        questionAuthorId: change.authorId,
        question: change.question,
        topicName: change.topicName,
      });
      await this.notifyOtherAdmins(actorId, {
        kind: 'status-changed',
        from: change.from,
        subject: change,
      });
    }
    return { id: change.id, status: change.status };
  }

  async deleteItem(id: string, actorId: string): Promise<void> {
    const deleted = await this.contentBank.deleteItem(id);
    await this.reviewQueue.recordActivity({
      kind: 'deleted',
      actorId,
      questionId: null,
      questionAuthorId: deleted.authorId,
      question: deleted.question,
      topicName: deleted.topicName,
    });
    await this.notifyOtherAdmins(actorId, { kind: 'deleted', subject: deleted });
  }

  /**
   * @description Every question matching the list's search and filters, as CSV text, in the same
   * order the table shows them. Read a page at a time, up to `CONTENT_BANK_EXPORT_MAX_ROWS`.
   */
  async exportCsv(query: ListContentBankItemsDto): Promise<string> {
    const rows: ContentBankItem[] = [];
    for (let page = 1; rows.length < CONTENT_BANK_EXPORT_MAX_ROWS; page += 1) {
      const result = await this.contentBank.listItems({ ...query, page, pageSize: 100 });
      rows.push(...result.items);
      if (result.items.length === 0 || rows.length >= result.total) break;
    }
    return contentBankItemsToCsv(rows.slice(0, CONTENT_BANK_EXPORT_MAX_ROWS));
  }

  /**
   * @description Moves several questions to `status`, each with the same rules as a single move
   * (a published question can't go back, nobody approves their own question, and so on). A
   * question that isn't allowed is listed in `failed` with the reason and doesn't stop the rest.
   * Every move is added to the activity history, but the other admins get one notice for the
   * whole batch rather than one per question.
   */
  async bulkUpdateStatus(
    ids: string[],
    status: ContentBankStatus,
    actorId: string,
  ): Promise<BulkContentBankResponse> {
    const moved: QuestionBankNoticeSubject[] = [];
    const failed: BulkContentBankResponse['failed'] = [];
    for (const id of ids) {
      try {
        const change = await this.contentBank.updateItemStatus(id, status, actorId);
        if (change.from === change.status) continue;
        moved.push(change);
        await this.reviewQueue.recordActivity({
          kind:
            change.status === 'published'
              ? 'approved'
              : change.status === 'under-review'
                ? 'submitted'
                : 'moved-to-draft',
          actorId,
          questionId: change.id,
          questionAuthorId: change.authorId,
          question: change.question,
          topicName: change.topicName,
        });
      } catch (error) {
        failed.push({ id, message: (error as Error).message });
      }
    }
    if (moved.length > 0) {
      await this.notifyOtherAdmins(actorId, {
        kind: 'bulk-status-changed',
        subjects: moved,
        to: status,
      });
    }
    return { succeeded: moved.length, failed };
  }

  /**
   * @description Deletes several questions, each with the same rules as a single delete (one that
   * students have answered, or that sits on a Mock Exam paper, is refused and listed in `failed`).
   * One notice goes to the other admins for the whole batch.
   */
  async bulkDelete(ids: string[], actorId: string): Promise<BulkContentBankResponse> {
    const deleted: QuestionBankNoticeSubject[] = [];
    const failed: BulkContentBankResponse['failed'] = [];
    for (const id of ids) {
      try {
        const gone = await this.contentBank.deleteItem(id);
        deleted.push(gone);
        await this.reviewQueue.recordActivity({
          kind: 'deleted',
          actorId,
          questionId: null,
          questionAuthorId: gone.authorId,
          question: gone.question,
          topicName: gone.topicName,
        });
      } catch (error) {
        failed.push({ id, message: (error as Error).message });
      }
    }
    if (deleted.length > 0) {
      await this.notifyOtherAdmins(actorId, { kind: 'bulk-deleted', subjects: deleted });
    }
    return { succeeded: deleted.length, failed };
  }

  /** Also used by the Review queue's approve/reject/submit. */
  async notifyOtherAdmins(actorId: string, event: QuestionBankEvent): Promise<void> {
    try {
      const [actor, recipients] = await Promise.all([
        this.authService.findSafeUserById(actorId),
        this.authService.listStaffIdsExcept(actorId),
      ]);
      const actorName = [actor.firstName, actor.lastName].filter(Boolean).join(' ') || actor.email;
      await this.notifications.push(recipients, {
        kind: NotificationKind.QUESTION_BANK_ACTIVITY,
        ...describeQuestionBankEvent(actorName, event),
      });
    } catch (error) {
      this.logger.warn(
        `Question bank notification (${event.kind}) failed: ${(error as Error).message}`,
      );
    }
  }
}
