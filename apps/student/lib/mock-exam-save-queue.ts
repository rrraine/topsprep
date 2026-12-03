/** How long to wait before each retry of a failed save (so 4 retries, ~15s in total). */
export const DEFAULT_SAVE_RETRY_DELAYS_MS: readonly number[] = [1_000, 2_000, 4_000, 8_000];

/** How long `flush` (used by Submit) waits for in-flight/retrying saves before giving up. */
export const DEFAULT_FLUSH_TIMEOUT_MS = 20_000;

const DRAFT_KEY_PREFIX = 'pebble:mock-exam-drafts:';

type EntryStatus = 'saving' | 'failed';

interface Entry {
  /** The newest text the student typed for this question. */
  value: string;
  status: EntryStatus;
  /** A drain loop is currently running for this question. */
  running: boolean;
  /** Failed tries since the last success / the last fresh edit. */
  attempts: number;
}

export interface SaveQueueOptions {
  readonly attemptId: string;
  /** Sends one answer to the server; rejects on failure. */
  readonly save: (questionId: string, value: string) => Promise<void>;
  /** Failures that retrying cannot fix (e.g. the exam is already closed). */
  readonly isPermanentError?: (error: unknown) => boolean;
  readonly retryDelaysMs?: readonly number[];
  /** Where unsaved answers are kept so a closed tab or dead connection loses nothing. */
  readonly storage?: Pick<Storage, 'getItem' | 'setItem' | 'removeItem'> | null;
  /** Called whenever the saving/failed picture changes. */
  readonly onChange?: () => void;
  /** Injectable for tests. */
  readonly sleep?: (ms: number) => Promise<void>;
}

export interface SaveQueueSnapshot {
  /** Questions with a save in flight or waiting to retry. */
  readonly saving: number;
  /** Questions whose answer is NOT on the server and is no longer retrying on its own. */
  readonly failedQuestionIds: readonly string[];
  /** At least one answer has been confirmed saved by the server in this visit. */
  readonly hasSaved: boolean;
}

/**
 * @description Reliable autosave for the Mock Exam. Per question, only one save is in flight at a
 * time and newer text replaces older text waiting behind it — so saves can never land out of order
 * and an old edit can never overwrite a newer one. A failed save is retried with growing waits;
 * if it still fails the question stays marked `failed` (it does not silently disappear when another
 * question saves fine) until it is retried or edited again. Every unsaved answer is also kept in
 * browser storage until the server confirms it, and `flush` lets Submit wait for all of it.
 */
export class MockExamSaveQueue {
  private readonly entries = new Map<string, Entry>();
  private hasSaved = false;
  private readonly idleWaiters: Array<() => void> = [];
  private readonly retryDelays: readonly number[];
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(private readonly options: SaveQueueOptions) {
    this.retryDelays = options.retryDelaysMs ?? DEFAULT_SAVE_RETRY_DELAYS_MS;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  /** Records the newest text for a question and makes sure a save is running for it. */
  enqueue(questionId: string, value: string): void {
    const existing = this.entries.get(questionId);
    if (existing) {
      existing.value = value;
      // A fresh edit gives a failed question a clean slate of retries.
      existing.attempts = 0;
      existing.status = 'saving';
      this.persist();
      this.changed();
      if (!existing.running) void this.drain(questionId, existing);
      return;
    }
    const entry: Entry = { value, status: 'saving', running: false, attempts: 0 };
    this.entries.set(questionId, entry);
    this.persist();
    this.changed();
    void this.drain(questionId, entry);
  }

  /** Gives every failed question another go (the "Retry" button, and Submit's last chance). */
  retryFailed(): void {
    for (const [questionId, entry] of this.entries) {
      if (entry.status !== 'failed' || entry.running) continue;
      entry.attempts = 0;
      entry.status = 'saving';
      void this.drain(questionId, entry);
    }
    this.changed();
  }

  snapshot(): SaveQueueSnapshot {
    const failedQuestionIds: string[] = [];
    let saving = 0;
    for (const [questionId, entry] of this.entries) {
      if (entry.status === 'failed') failedQuestionIds.push(questionId);
      else saving += 1;
    }
    return { saving, failedQuestionIds, hasSaved: this.hasSaved };
  }

  /**
   * Waits until nothing is in flight or retrying, then resolves with the questions that are still
   * not saved (empty = everything is on the server). Gives failed questions one more try first.
   * Never waits longer than `timeoutMs`.
   */
  async flush(timeoutMs: number = DEFAULT_FLUSH_TIMEOUT_MS): Promise<string[]> {
    this.retryFailed();
    if (!this.isBusy()) return this.snapshot().failedQuestionIds.slice();

    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, timeoutMs);
      this.idleWaiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
    return [...this.entries.keys()];
  }

  /** Every answer the server has not confirmed (in flight, retrying or failed): what Submit
   *  sends along so a failing autosave can never block, or lose, the exam. */
  unsavedAnswers(): Array<{ questionId: string; value: string }> {
    return [...this.entries].map(([questionId, entry]) => ({ questionId, value: entry.value }));
  }

  /** Unsaved answers kept in browser storage from an earlier session of this attempt. */
  readStoredDrafts(): Record<string, string> {
    try {
      const raw = this.options.storage?.getItem(DRAFT_KEY_PREFIX + this.options.attemptId);
      const parsed: unknown = raw ? JSON.parse(raw) : {};
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      return Object.fromEntries(
        Object.entries(parsed as Record<string, unknown>).filter(
          (pair): pair is [string, string] => typeof pair[1] === 'string',
        ),
      );
    } catch {
      return {};
    }
  }

  /** Forget everything — called once the exam is submitted. */
  clearStoredDrafts(): void {
    try {
      this.options.storage?.removeItem(DRAFT_KEY_PREFIX + this.options.attemptId);
    } catch {
      // Storage can be blocked (private window); nothing to clean up then.
    }
  }

  private isBusy(): boolean {
    for (const entry of this.entries.values()) if (entry.running) return true;
    return false;
  }

  private async drain(questionId: string, entry: Entry): Promise<void> {
    entry.running = true;
    try {
      for (;;) {
        const sending = entry.value;
        try {
          await this.options.save(questionId, sending);
          if (entry.value !== sending) {
            // Typed more while this save was in flight — send the newer text next.
            entry.attempts = 0;
            continue;
          }
          this.entries.delete(questionId);
          this.hasSaved = true;
          this.persist();
          return;
        } catch (error) {
          const permanent = this.options.isPermanentError?.(error) ?? false;
          if (permanent || entry.attempts >= this.retryDelays.length) {
            entry.status = 'failed';
            return;
          }
          const delay = this.retryDelays[entry.attempts]!;
          entry.attempts += 1;
          await this.sleep(delay);
        }
      }
    } finally {
      entry.running = false;
      this.changed();
      if (!this.isBusy()) this.releaseWaiters();
    }
  }

  private releaseWaiters(): void {
    for (const resolve of this.idleWaiters.splice(0)) resolve();
  }

  private persist(): void {
    const drafts: Record<string, string> = {};
    for (const [questionId, entry] of this.entries) drafts[questionId] = entry.value;
    try {
      const key = DRAFT_KEY_PREFIX + this.options.attemptId;
      if (Object.keys(drafts).length === 0) this.options.storage?.removeItem(key);
      else this.options.storage?.setItem(key, JSON.stringify(drafts));
    } catch {
      // Storage can be full or blocked — saving to the server still works without the local copy.
    }
  }

  private changed(): void {
    this.options.onChange?.();
  }
}
