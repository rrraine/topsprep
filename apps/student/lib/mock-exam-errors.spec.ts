import { describe, expect, it } from 'vitest';
import {
  MockExamClosedError,
  MockExamRequestError,
  isPermanentSaveError,
} from './mock-exam-errors';

describe('isPermanentSaveError', () => {
  it('stops retrying an answer the server refused or an exam that is closed', () => {
    expect(isPermanentSaveError(new MockExamClosedError('closed'))).toBe(true);
    expect(isPermanentSaveError(new MockExamRequestError('too big', 413))).toBe(true);
    expect(isPermanentSaveError(new MockExamRequestError('bad', 400))).toBe(true);
    expect(isPermanentSaveError(new MockExamRequestError('gone', 404))).toBe(true);
  });

  it('keeps retrying when the connection or the server is the problem', () => {
    expect(isPermanentSaveError(new TypeError('Failed to fetch'))).toBe(false);
    expect(isPermanentSaveError(new DOMException('timeout', 'TimeoutError'))).toBe(false);
    expect(isPermanentSaveError(new MockExamRequestError('busy', 429))).toBe(false);
    expect(isPermanentSaveError(new MockExamRequestError('down', 503))).toBe(false);
    expect(isPermanentSaveError(new MockExamRequestError('expired', 401))).toBe(false);
  });
});
