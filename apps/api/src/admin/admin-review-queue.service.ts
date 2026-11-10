import { Injectable } from '@nestjs/common';
import type {
  CreateContentBankItemInput,
  QuestionBankActivityPage,
  QuestionBankActivityQuery,
  QuestionBankActivitySummary,
  ReviewPerson,
  ReviewQueueListResponse,
  ReviewQueueView,
} from '@topsprep/types';
import { ReviewQueueService } from '../review-queue/index.js';
import { AdminContentBankService } from './admin-content-bank.service.js';

/**
 * @description The Admin Review queue routes. Approving, rejecting and sending for review each
 * notify the other admins, the same way a Content Bank status move does; edits don't.
 */
@Injectable()
export class AdminReviewQueueService {
  constructor(
    private readonly reviewQueue: ReviewQueueService,
    private readonly adminContentBank: AdminContentBankService,
  ) {}

  list(view: ReviewQueueView, viewerId: string): Promise<ReviewQueueListResponse> {
    return this.reviewQueue.list(view, viewerId);
  }

  async approve(id: string, actorId: string): Promise<void> {
    const subject = await this.reviewQueue.approve(id, actorId);
    await this.adminContentBank.notifyOtherAdmins(actorId, {
      kind: 'status-changed',
      from: subject.from,
      subject: { ...subject, status: 'published' },
    });
  }

  async reject(id: string, reason: string, actorId: string): Promise<void> {
    const subject = await this.reviewQueue.reject(id, reason, actorId);
    await this.adminContentBank.notifyOtherAdmins(actorId, {
      kind: 'rejected',
      reason: reason.trim(),
      subject: { ...subject, status: 'draft' },
    });
  }

  async submit(id: string, actorId: string): Promise<void> {
    const subject = await this.reviewQueue.submit(id, actorId);
    await this.adminContentBank.notifyOtherAdmins(actorId, {
      kind: 'status-changed',
      from: subject.from,
      subject: { ...subject, status: 'under-review' },
    });
  }

  update(id: string, input: CreateContentBankItemInput, actorId: string): Promise<void> {
    return this.reviewQueue.update(id, input, actorId);
  }

  getActivitySummary(viewerId: string): Promise<QuestionBankActivitySummary> {
    return this.reviewQueue.getActivitySummary(viewerId);
  }

  getActivity(
    query: QuestionBankActivityQuery,
    viewerId: string,
  ): Promise<QuestionBankActivityPage> {
    return this.reviewQueue.getActivity(query, viewerId);
  }

  listActivityPeople(viewerId: string): Promise<ReviewPerson[]> {
    return this.reviewQueue.listActivityPeople(viewerId);
  }
}
