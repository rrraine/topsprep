import { ReviewStatus } from '@topsprep/db';
import { describe, expect, it } from 'vitest';
import {
  isInReviewQueueView,
  reviewPermissionsFor,
  toReviewQueueStatus,
  type ReviewPermissionSubject,
} from './review-permissions.util.js';

const ME = 'me';
const OTHER = 'other';

const subject = (overrides: Partial<ReviewPermissionSubject> = {}): ReviewPermissionSubject => ({
  status: 'under-review',
  submittedById: OTHER,
  lastEditedById: null,
  ...overrides,
});

describe('toReviewQueueStatus', () => {
  it('maps PENDING to under review and DRAFT to draft', () => {
    expect(toReviewQueueStatus(ReviewStatus.PENDING, null)).toBe('under-review');
    expect(toReviewQueueStatus(ReviewStatus.DRAFT, null)).toBe('draft');
  });

  it('only calls a REJECTED row rejected when it has a reason', () => {
    expect(toReviewQueueStatus(ReviewStatus.REJECTED, 'Wrong answer key.')).toBe('rejected');
    // Saved before rejection reasons existed, when REJECTED meant Draft.
    expect(toReviewQueueStatus(ReviewStatus.REJECTED, null)).toBe('draft');
  });
});

describe('reviewPermissionsFor', () => {
  it("lets a reviewer approve and reject someone else's question under review", () => {
    const actions = reviewPermissionsFor(subject(), ME);
    expect(actions.approve.allowed).toBe(true);
    expect(actions.reject.allowed).toBe(true);
    expect(actions.submit.allowed).toBe(false);
  });

  it('never lets the author approve or reject their own question', () => {
    const actions = reviewPermissionsFor(subject({ submittedById: ME }), ME);
    expect(actions.approve).toEqual({
      allowed: false,
      reason: 'You submitted this question, so someone else has to approve it.',
    });
    expect(actions.reject.allowed).toBe(false);
  });

  it('never lets the last editor approve, but they may still reject', () => {
    const actions = reviewPermissionsFor(subject({ lastEditedById: ME }), ME);
    expect(actions.approve.reason).toBe(
      'You made the last edit, so someone else has to check and approve it.',
    );
    expect(actions.reject.allowed).toBe(true);
  });

  it('only approves or rejects questions under review', () => {
    const actions = reviewPermissionsFor(subject({ status: 'draft' }), ME);
    expect(actions.approve.allowed).toBe(false);
    expect(actions.reject.allowed).toBe(false);
  });

  it('lets only the author send their draft or rejected question for review', () => {
    expect(
      reviewPermissionsFor(subject({ status: 'rejected', submittedById: ME }), ME).submit,
    ).toEqual({ allowed: true, reason: null });
    expect(reviewPermissionsFor(subject({ status: 'draft' }), ME).submit.allowed).toBe(false);
  });

  it('lets anyone send a question with no recorded author for review', () => {
    const actions = reviewPermissionsFor(subject({ status: 'draft', submittedById: null }), ME);
    expect(actions.submit.allowed).toBe(true);
  });
});

describe('isInReviewQueueView', () => {
  it("puts only other people's questions under review in To review", () => {
    expect(isInReviewQueueView('to-review', subject(), ME)).toBe(true);
    expect(isInReviewQueueView('to-review', subject({ submittedById: ME }), ME)).toBe(false);
    expect(isInReviewQueueView('to-review', subject({ status: 'draft' }), ME)).toBe(false);
  });

  it("puts the viewer's own questions in My questions, in any status", () => {
    expect(isInReviewQueueView('mine', subject({ submittedById: ME, status: 'draft' }), ME)).toBe(
      true,
    );
    expect(isInReviewQueueView('mine', subject(), ME)).toBe(false);
  });

  it('puts every rejected question in Rejected', () => {
    expect(isInReviewQueueView('rejected', subject({ status: 'rejected' }), ME)).toBe(true);
    expect(isInReviewQueueView('rejected', subject(), ME)).toBe(false);
  });
});
