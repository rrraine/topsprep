import { describe, expect, it } from 'vitest';
import { deleteBlockedReason, statusMovesFor } from './content-bank-rules.util.js';

describe('statusMovesFor', () => {
  it('lets a draft go to review, but not straight to published', () => {
    const moves = statusMovesFor('draft');
    expect(moves.allowed).toEqual(['under-review']);
  });

  it('lets an item under review be approved (published) or sent back', () => {
    const moves = statusMovesFor('under-review');
    expect(moves.allowed).toEqual(['draft', 'published']);
    expect(moves.note).toBeNull();
  });

  it('never moves a published item back', () => {
    const moves = statusMovesFor('published');
    expect(moves.allowed).toEqual([]);
    expect(moves.note).toMatch(/students may already have answered/);
  });
});

describe('deleteBlockedReason', () => {
  it('always allows deleting drafts and items under review', () => {
    expect(deleteBlockedReason('draft', { responses: 9, mockExamUses: 9 })).toBeNull();
    expect(deleteBlockedReason('under-review', { responses: 0, mockExamUses: 0 })).toBeNull();
  });

  it('allows deleting a published item nothing references', () => {
    expect(deleteBlockedReason('published', { responses: 0, mockExamUses: 0 })).toBeNull();
  });

  it('blocks deleting a published item with student answers or Mock Exam use', () => {
    expect(deleteBlockedReason('published', { responses: 3, mockExamUses: 0 })).toMatch(/answered/);
    expect(deleteBlockedReason('published', { responses: 0, mockExamUses: 1 })).toMatch(
      /Mock Exam/,
    );
  });
});

describe('deleteBlockedReason for a simulation paper question', () => {
  it('blocks deleting it whatever its status', () => {
    for (const status of ['draft', 'under-review', 'published'] as const) {
      expect(
        deleteBlockedReason(status, { responses: 0, mockExamUses: 0, onSimulationPaper: true }),
      ).toMatch(/Simulation Exam paper/);
    }
  });
});
