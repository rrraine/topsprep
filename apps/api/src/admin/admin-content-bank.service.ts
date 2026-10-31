import { Injectable, Logger } from '@nestjs/common';
import { NotificationKind } from '@topsprep/db';
import type {
  ContentBankItemDetail,
  ContentBankStatus,
  ImportContentBankItemsResponse,
  UpdateContentBankItemStatusResponse,
} from '@topsprep/types';
import { AuthService } from '../auth/index.js';
import { ContentBankService } from '../content-bank/index.js';
import { NotificationsService } from '../notifications/index.js';
import type { CreateContentBankItemDto } from './dto/create-content-bank-item.dto.js';
import {
  describeQuestionBankEvent,
  type QuestionBankEvent,
  type QuestionBankNoticeSubject,
} from './question-bank-notice.util.js';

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

  async createItem(input: CreateContentBankItemDto, actorId: string): Promise<void> {
    const created = await this.contentBank.createItem(input, actorId);
    await this.notifyOtherAdmins(actorId, { kind: 'created', subject: created });
  }

  /**
   * @description Saves each row on its own, so one bad row (e.g. a topic that no longer exists)
   * doesn't drop the rest, then sends one notice for the whole import.
   */
  async importItems(
    items: CreateContentBankItemDto[],
    actorId: string,
  ): Promise<ImportContentBankItemsResponse> {
    const created: QuestionBankNoticeSubject[] = [];
    const failed: ImportContentBankItemsResponse['failed'] = [];
    for (const [index, item] of items.entries()) {
      try {
        created.push(await this.contentBank.createItem(item, actorId));
      } catch (error) {
        failed.push({ row: index + 1, message: (error as Error).message });
      }
    }
    if (created.length > 0) {
      await this.notifyOtherAdmins(actorId, { kind: 'imported', subjects: created });
    }
    return { created: created.length, failed };
  }

  getItem(id: string, viewerId: string): Promise<ContentBankItemDetail> {
    return this.contentBank.getItemDetail(id, viewerId);
  }

  async updateItemStatus(
    id: string,
    status: ContentBankStatus,
    actorId: string,
  ): Promise<UpdateContentBankItemStatusResponse> {
    const change = await this.contentBank.updateItemStatus(id, status, actorId);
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
