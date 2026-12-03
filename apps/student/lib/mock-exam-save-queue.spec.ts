import { describe, expect, it, vi } from 'vitest';
import { MockExamSaveQueue } from './mock-exam-save-queue';

function memoryStorage(): Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> & {
  data: Map<string, string>;
} {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const noWait = (): Promise<void> => Promise.resolve();

describe('MockExamSaveQueue', () => {
  it('saves an answer and leaves nothing pending', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, sleep: noWait });

    queue.enqueue('q1', 'hello');
    expect(await queue.flush()).toEqual([]);

    expect(save).toHaveBeenCalledWith('q1', 'hello');
    expect(queue.snapshot()).toEqual({ saving: 0, failedQuestionIds: [], hasSaved: true });
  });

  it('retries a failed save and succeeds on a later try', async () => {
    const save = vi
      .fn()
      .mockRejectedValueOnce(new Error('network'))
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValue(undefined);
    const sleep = vi.fn().mockResolvedValue(undefined);
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, sleep });

    queue.enqueue('q1', 'hello');
    expect(await queue.flush()).toEqual([]);

    expect(save).toHaveBeenCalledTimes(3);
    expect(sleep).toHaveBeenNthCalledWith(1, 1_000);
    expect(sleep).toHaveBeenNthCalledWith(2, 2_000);
  });

  it('keeps a question marked failed after the retries run out, until it is retried', async () => {
    const save = vi.fn().mockRejectedValue(new Error('down'));
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, sleep: noWait });

    queue.enqueue('q1', 'hello');
    // flush retries once more at the end, so look at the state right after the first round.
    await new Promise((r) => setTimeout(r, 0));
    expect(queue.snapshot().failedQuestionIds).toEqual(['q1']);
    expect(save).toHaveBeenCalledTimes(5); // first try + 4 retries

    save.mockResolvedValue(undefined);
    queue.retryFailed();
    expect(await queue.flush()).toEqual([]);
  });

  it('does not hide an earlier failure when another question saves fine', async () => {
    const save = vi.fn(async (questionId: string) => {
      if (questionId === 'q1') throw new Error('bad');
    });
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, sleep: noWait });

    queue.enqueue('q1', 'one');
    queue.enqueue('q2', 'two');
    await new Promise((r) => setTimeout(r, 0));

    expect(queue.snapshot().failedQuestionIds).toEqual(['q1']);
  });

  it('never retries a permanent failure', async () => {
    const save = vi.fn().mockRejectedValue(new Error('closed'));
    const queue = new MockExamSaveQueue({
      attemptId: 'a1',
      save,
      sleep: noWait,
      isPermanentError: () => true,
    });

    queue.enqueue('q1', 'late');
    await new Promise((r) => setTimeout(r, 0));

    expect(save).toHaveBeenCalledTimes(1);
    expect(queue.snapshot().failedQuestionIds).toEqual(['q1']);
  });

  it('keeps saves for one question in order: one in flight, the newest text wins', async () => {
    const sent: string[] = [];
    let release: (() => void) | undefined;
    const save = vi.fn(async (_q: string, value: string) => {
      sent.push(value);
      if (sent.length === 1) await new Promise<void>((resolve) => (release = resolve));
    });
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, sleep: noWait });

    queue.enqueue('q1', 'a');
    queue.enqueue('q1', 'ab');
    queue.enqueue('q1', 'abc');
    expect(save).toHaveBeenCalledTimes(1); // only 'a' is in flight; the rest wait behind it
    release?.();
    await queue.flush();

    expect(sent).toEqual(['a', 'abc']); // 'ab' was skipped, and nothing went out of order
  });

  it('keeps unsaved answers in storage until the server confirms them', async () => {
    const storage = memoryStorage();
    let release: (() => void) | undefined;
    const save = vi.fn(() => new Promise<void>((resolve) => (release = resolve)));
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, storage, sleep: noWait });

    queue.enqueue('q1', 'draft text');
    expect(queue.readStoredDrafts()).toEqual({ q1: 'draft text' });

    release?.();
    await queue.flush();
    expect(queue.readStoredDrafts()).toEqual({});
  });

  it('survives unreadable or blocked storage', async () => {
    const storage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    const save = vi.fn().mockResolvedValue(undefined);
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, storage, sleep: noWait });

    queue.enqueue('q1', 'x');
    expect(await queue.flush()).toEqual([]);
    expect(queue.readStoredDrafts()).toEqual({});
  });

  it('flush gives up after its timeout and reports what is still unsaved', async () => {
    const save = vi.fn(() => new Promise<void>(() => undefined)); // never settles
    const queue = new MockExamSaveQueue({ attemptId: 'a1', save, sleep: noWait });

    queue.enqueue('q1', 'x');

    expect(await queue.flush(10)).toEqual(['q1']);
  });

  it('lists every answer the server has not confirmed, so Submit can send them along', async () => {
    const save = vi.fn().mockRejectedValue(new Error('offline'));
    const queue = new MockExamSaveQueue({
      attemptId: 'a1',
      save,
      sleep: noWait,
      retryDelaysMs: [1],
    });

    queue.enqueue('q1', 'first');
    queue.enqueue('q2', 'second');
    await queue.flush();

    expect(queue.unsavedAnswers()).toEqual([
      { questionId: 'q1', value: 'first' },
      { questionId: 'q2', value: 'second' },
    ]);
  });

  it('reports nothing unsaved once the server confirmed everything', async () => {
    const queue = new MockExamSaveQueue({
      attemptId: 'a1',
      save: vi.fn().mockResolvedValue(undefined),
      sleep: noWait,
    });
    queue.enqueue('q1', 'hello');
    await queue.flush();
    expect(queue.unsavedAnswers()).toEqual([]);
  });
});
