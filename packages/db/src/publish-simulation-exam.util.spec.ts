import { describe, expect, it, vi } from 'vitest';
import {
  connectionHost,
  isLocalHost,
  parsePublishArgs,
  planPublish,
  publishQuestions,
  type PublishCandidate,
} from './publish-simulation-exam.util.js';

// Invented placeholders only.
const draft = (extra: Partial<PublishCandidate> = {}): PublishCandidate => ({
  type: 'MULTIPLE_CHOICE',
  hasDraft: true,
  hasItem: false,
  hasMcqOption: true,
  hasModelAnswer: false,
  ...extra,
});
const published = draft({ hasItem: true, hasDraft: false });

describe('planPublish', () => {
  it('refuses an empty paper', () => {
    expect(planPublish([]).action).toBe('refuse');
  });
  it('publishes a paper of clean drafts', () => {
    const essay = draft({ type: 'DESCRIPTIVE', hasMcqOption: false, hasModelAnswer: true });
    expect(planPublish([draft(), essay])).toEqual({ action: 'publish', count: 2 });
  });
  it('is a no-op when every item is already published', () => {
    expect(planPublish([published])).toEqual({ action: 'noop', count: 1 });
  });
  it('refuses a partly published paper', () => {
    expect(planPublish([published, draft()]).action).toBe('refuse');
  });
  it('refuses a slot with no draft row', () => {
    expect(planPublish([draft({ hasDraft: false })]).action).toBe('refuse');
  });
  it('refuses a slot missing its child row, per type', () => {
    expect(planPublish([draft({ hasMcqOption: false })]).action).toBe('refuse');
    expect(planPublish([draft({ type: 'SHORT_ANSWER', hasMcqOption: false })]).action).toBe(
      'refuse',
    );
    expect(planPublish([draft({ type: 'CRITICAL_THINKING' })]).action).toBe('refuse');
  });
});

describe('parsePublishArgs', () => {
  it('requires --exam and --approved-by', () => {
    expect(() => parsePublishArgs([])).toThrow();
    expect(() => parsePublishArgs(['--exam', 'X'])).toThrow();
    expect(() => parsePublishArgs(['--exam', 'X', '--approved-by', '--yes'])).toThrow();
  });
  it('reads the flags', () => {
    expect(parsePublishArgs(['--exam', 'X', '--approved-by', 'Dev', '--dry-run', '--yes'])).toEqual(
      { exam: 'X', approvedBy: 'Dev', dryRun: true, yes: true },
    );
  });
});

describe('host helpers', () => {
  it('extracts the host without credentials', () => {
    expect(connectionHost('postgresql://u:secret@db.example.com:5432/x')).toBe('db.example.com');
    expect(connectionHost(undefined)).toBe('unknown');
    expect(connectionHost('nonsense')).toBe('unknown');
  });
  it('knows loopback', () => {
    expect(isLocalHost('localhost')).toBe(true);
    expect(isLocalHost('db.example.com')).toBe(false);
  });
});

describe('publishQuestions', () => {
  it('touches only the given question ids', async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 2 });
    const createMany = vi.fn().mockResolvedValue({ count: 2 });
    await publishQuestions({ questionDraft: { deleteMany }, questionItem: { createMany } }, [
      'a',
      'b',
    ]);
    expect(deleteMany).toHaveBeenCalledWith({ where: { id: { in: ['a', 'b'] }, status: 'DRAFT' } });
    expect(createMany).toHaveBeenCalledWith({ data: [{ id: 'a' }, { id: 'b' }] });
  });
  it('throws without creating items when a draft is gone', async () => {
    const createMany = vi.fn();
    await expect(
      publishQuestions(
        {
          questionDraft: { deleteMany: vi.fn().mockResolvedValue({ count: 1 }) },
          questionItem: { createMany },
        },
        ['a', 'b'],
      ),
    ).rejects.toThrow();
    expect(createMany).not.toHaveBeenCalled();
  });
});
