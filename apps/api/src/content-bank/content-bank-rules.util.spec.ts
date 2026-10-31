import { describe, expect, it } from 'vitest';
import { deleteBlockedReason, statusMovesFor } from './content-bank-rules.util.js';

describe('statusMovesFor', () => {
  it('lets a draft go to review, but not straight to published', () => {
    const moves = statusMovesFor({ status: 'draft', submittedById: 'a1', viewerId: 'a1' });
    expect(moves.allowed).toEqual(['under-review']);
  });

  it('lets another admin approve (publish) or send back an item under review', () => {
    const moves = statusMovesFor({ status: 'under-review', submittedById: 'a1', viewerId: 'a2' });
    expect(moves.allowed).toEqual(['draft', 'published']);
    expect(moves.note).toBeNull();
  });

  it('never lets the submitter approve their own item', () => {
    const moves = statusMovesFor({ status: 'under-review', submittedById: 'a1', viewerId: 'a1' });
    expect(moves.allowed).toEqual(['draft']);
    expect(moves.note).toMatch(/another admin/);
  });

  it('lets anyone approve when the submitter account is gone', () => {
    const moves = statusMovesFor({ status: 'under-review', submittedById: null, viewerId: 'a2' });
    expect(moves.allowed).toContain('published');
  });

  it('never moves a published item back', () => {
    const moves = statusMovesFor({ status: 'published', submittedById: null, viewerId: 'a1' });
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
