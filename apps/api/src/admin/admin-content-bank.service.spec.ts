import { describe, expect, it, vi } from 'vitest';
import { ConflictException } from '@nestjs/common';
import { AdminContentBankService } from './admin-content-bank.service.js';

function build() {
  const contentBank = {
    updateItemStatus: vi.fn(),
    deleteItem: vi.fn(),
    listItems: vi.fn(),
  };
  const authService = {
    findSafeUserById: vi
      .fn()
      .mockResolvedValue({ firstName: 'Ana', lastName: 'Cruz', email: 'a@x' }),
    listStaffIdsExcept: vi.fn().mockResolvedValue(['other-admin']),
  };
  const notifications = { push: vi.fn().mockResolvedValue(undefined) };
  const reviewQueue = { recordActivity: vi.fn().mockResolvedValue(undefined) };
  const storage = { uploadContentBankImage: vi.fn() };
  const service = new AdminContentBankService(
    contentBank as never,
    authService as never,
    notifications as never,
    reviewQueue as never,
    storage as never,
  );
  return { service, contentBank, notifications, reviewQueue, storage };
}

const change = (id: string, from: string, status: string) => ({
  id,
  from,
  status,
  question: `Question ${id}`,
  topicName: 'Joins',
  authorId: 'author-1',
});

describe('AdminContentBankService bulk actions', () => {
  it('moves what it can, lists what it cannot, and sends one notice for the batch', async () => {
    const { service, contentBank, notifications, reviewQueue } = build();
    contentBank.updateItemStatus
      .mockResolvedValueOnce(change('a', 'draft', 'under-review'))
      .mockRejectedValueOnce(new ConflictException("Published questions can't be moved back."))
      .mockResolvedValueOnce(change('c', 'under-review', 'under-review'));

    const result = await service.bulkUpdateStatus(['a', 'b', 'c'], 'under-review', 'actor-1');

    // `c` was already there, so it isn't counted or announced.
    expect(result).toEqual({
      succeeded: 1,
      failed: [{ id: 'b', message: "Published questions can't be moved back." }],
    });
    expect(reviewQueue.recordActivity).toHaveBeenCalledTimes(1);
    expect(notifications.push).toHaveBeenCalledTimes(1);
  });

  it('sends no notice when nothing moved', async () => {
    const { service, contentBank, notifications } = build();
    contentBank.updateItemStatus.mockRejectedValue(new ConflictException('no'));

    const result = await service.bulkUpdateStatus(['a'], 'draft', 'actor-1');

    expect(result.succeeded).toBe(0);
    expect(notifications.push).not.toHaveBeenCalled();
  });

  it('deletes what it can, keeps the refusals, and logs each delete once', async () => {
    const { service, contentBank, notifications, reviewQueue } = build();
    contentBank.deleteItem
      .mockResolvedValueOnce({
        question: 'Q1',
        topicName: 'Joins',
        status: 'draft',
        authorId: null,
      })
      .mockRejectedValueOnce(new ConflictException('Students have already answered this.'));

    const result = await service.bulkDelete(['a', 'b'], 'actor-1');

    expect(result).toEqual({
      succeeded: 1,
      failed: [{ id: 'b', message: 'Students have already answered this.' }],
    });
    expect(reviewQueue.recordActivity).toHaveBeenCalledTimes(1);
    expect(notifications.push).toHaveBeenCalledTimes(1);
  });

  it('exports every page of matches as CSV', async () => {
    const { service, contentBank } = build();
    const row = (id: string) => ({
      id,
      question: `Q ${id}`,
      topic: 'Joins',
      type: 'multiple-choice',
      status: 'published',
      lastUpdated: '2026-12-01T00:00:00.000Z',
    });
    contentBank.listItems
      .mockResolvedValueOnce({ items: [row('a'), row('b')], total: 3 })
      .mockResolvedValueOnce({ items: [row('c')], total: 3 });

    const csv = await service.exportCsv({ page: 1, pageSize: 20 } as never);

    expect(contentBank.listItems).toHaveBeenCalledTimes(2);
    expect(csv.trimEnd().split('\r\n')).toHaveLength(4); // header + 3 rows
  });
});
