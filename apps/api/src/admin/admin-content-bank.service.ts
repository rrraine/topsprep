import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { NotificationKind } from '@topsprep/db';
import type {
  ContentBankItemDetail,
  ContentBankStatus,
  ImportContentBankItemsResponse,
  UpdateContentBankItemStatusResponse,
} from '@topsprep/types';
import { AuthService, type AuthenticatedUser } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { NotificationsService } from '../notifications/index.js';
import type { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import {
  describeQuestionBankEvent,
  type QuestionBankEvent,
  type QuestionBankNoticeSubject,
} from './question-bank-notice.util.js';

/** Only an Admin may add a question straight as published — an Admin reviewer's own question
 *  needs a second person's approval, so it starts as a draft or under review. */
function assertMayAuthorWithStatus(actor: AuthenticatedUser, status: ContentBankStatus): void {
  if (status === 'published' && actor.role !== 'ADMIN') {
    throw new ForbiddenException('Admin reviewers can add questions as Draft or Under review only');
  }
}

/**
 * @description The Admin Content Bank actions that change the question bank (add, import, view,
 * move status, delete). Each successful change notifies every *other* admin with a
 * `QUESTION_BANK_ACTIVITY` notification. Notifying is best-effort: the change has already been
 * saved, so a failed notification is logged and never turns the request into an error.
 */
@Injectable()
export class AdminContentBankService {
  private readonly logger = new Logger(AdminContentBankService.name);

  constructor(
    private readonly contentBank: ContentBankService,
    private readonly authService: AuthService,
    private readonly notifications: NotificationsService,
  ) {}

  async createItem(input: CreateContentBankItemDto, actor: AuthenticatedUser): Promise<void> {
    assertMayAuthorWithStatus(actor, input.status);
    const created = await this.contentBank.createItem(input);
    await this.notifyOtherAdmins(actor.id, { kind: 'created', subject: created });
  }

  /**
   * @description Saves each row on its own, so one bad row (e.g. a topic that no longer exists)
   * doesn't drop the rest, then sends one notice for the whole import.
   */
  async importItems(
    items: CreateContentBankItemDto[],
    actor: AuthenticatedUser,
  ): Promise<ImportContentBankItemsResponse> {
    const created: QuestionBankNoticeSubject[] = [];
    const failed: ImportContentBankItemsResponse['failed'] = [];
    for (const [index, item] of items.entries()) {
      try {
        assertMayAuthorWithStatus(actor, item.status);
        created.push(await this.contentBank.createItem(item));
      } catch (error) {
        failed.push({ row: index + 1, message: (error as Error).message });
      }
    }
    if (created.length > 0) {
      await this.notifyOtherAdmins(actor.id, { kind: 'imported', subjects: created });
    }
    return { created: created.length, failed };
  }

  /** An Admin reviewer may view a question but not move or delete it here (both routes are
   *  Admin-only), so they're offered neither — they approve or reject in the Review queue. */
  async getItem(id: string, viewer: AuthenticatedUser): Promise<ContentBankItemDetail> {
    const detail = await this.contentBank.getItemDetail(id);
    if (viewer.role === 'ADMIN') return detail;
    return {
      ...detail,
      allowedStatuses: [],
      statusNote: 'Admin reviewers approve or reject questions in the Review queue.',
      deleteBlockedReason: 'Only an Admin can delete questions.',
    };
  }

  async updateItemStatus(
    id: string,
    status: ContentBankStatus,
    actorId: string,
  ): Promise<UpdateContentBankItemStatusResponse> {
    const change = await this.contentBank.updateItemStatus(id, status);
    if (change.from !== change.status) {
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
    await this.notifyOtherAdmins(actorId, { kind: 'deleted', subject: deleted });
  }

  private async notifyOtherAdmins(actorId: string, event: QuestionBankEvent): Promise<void> {
    try {
      const [actor, recipients] = await Promise.all([
        this.authService.findSafeUserById(actorId),
        this.authService.listAdminIdsExcept(actorId),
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
