import { describe, expect, it } from 'vitest';
import {
  addTime,
  clearProgress,
  progressStorageKey,
  readProgress,
  toSubmitResponses,
  writeProgress,
  type KeyValueStorage,
} from './pre-assessment-progress';

function memoryStorage(): KeyValueStorage & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

describe('pre-assessment progress', () => {
  const key = progressStorageKey('Ana@Example.com', 1);

  it('keys by lower-cased email and version', () => {
    expect(key).toBe('topsprep_pre_assessment:ana@example.com:v1');
  });

  it('round-trips saved choices and times', () => {
    const storage = memoryStorage();
    writeProgress(storage, key, { choices: { q1: '2', q2: 'idk' }, timesMs: { q1: 4000 } });

    expect(readProgress(storage, key)).toEqual({
      choices: { q1: '2', q2: 'idk' },
      timesMs: { q1: 4000 },
    });
  });

  it('ignores progress saved under an older version', () => {
    const storage = memoryStorage();
    writeProgress(storage, progressStorageKey('ana@example.com', 1), {
      choices: { q1: '2' },
      timesMs: {},
    });

    expect(readProgress(storage, progressStorageKey('ana@example.com', 2))).toEqual({
      choices: {},
      timesMs: {},
    });
  });

  it('treats corrupted or missing storage as empty', () => {
    const storage = memoryStorage();
    storage.setItem(key, '{not json');

    expect(readProgress(storage, key)).toEqual({ choices: {}, timesMs: {} });
    expect(readProgress(null, key)).toEqual({ choices: {}, timesMs: {} });
  });

  it('clears saved progress', () => {
    const storage = memoryStorage();
    writeProgress(storage, key, { choices: { q1: '2' }, timesMs: {} });
    clearProgress(storage, key);

    expect(storage.data.size).toBe(0);
  });

  it('adds time per question and ignores non-positive amounts', () => {
    expect(addTime({ q1: 1000 }, 'q1', 500)).toEqual({ q1: 1500 });
    expect(addTime({}, 'q2', 0)).toEqual({});
    expect(addTime({}, 'q2', -5)).toEqual({});
  });

  it('builds submit responses for answered questions only, with rounded times', () => {
    expect(
      toSubmitResponses({ choices: { q1: '2', q2: 'idk' }, timesMs: { q1: 4000.6, q3: 900 } }),
    ).toEqual([
      { questionId: 'q1', choice: '2', timeMs: 4001 },
      { questionId: 'q2', choice: 'idk', timeMs: 0 },
    ]);
  });
});
