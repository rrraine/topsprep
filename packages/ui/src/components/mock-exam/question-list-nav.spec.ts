import { describe, expect, it } from 'vitest';
import {
  isPartTabNavKey,
  isQuestionListNavKey,
  nextPartTabIndex,
  nextQuestionListIndex,
} from './question-list-nav';

describe('nextQuestionListIndex', () => {
  it('moves down and up one row, stopping at either end', () => {
    expect(nextQuestionListIndex('ArrowDown', 0, 3)).toBe(1);
    expect(nextQuestionListIndex('ArrowDown', 2, 3)).toBe(2);
    expect(nextQuestionListIndex('ArrowUp', 2, 3)).toBe(1);
    expect(nextQuestionListIndex('ArrowUp', 0, 3)).toBe(0);
  });

  it('jumps to the first and last row', () => {
    expect(nextQuestionListIndex('Home', 2, 5)).toBe(0);
    expect(nextQuestionListIndex('End', 0, 5)).toBe(4);
  });

  it('starts from an end when no row has focus yet', () => {
    expect(nextQuestionListIndex('ArrowDown', -1, 4)).toBe(0);
    expect(nextQuestionListIndex('ArrowUp', -1, 4)).toBe(3);
  });

  it('returns -1 for an empty list', () => {
    expect(nextQuestionListIndex('ArrowDown', -1, 0)).toBe(-1);
  });
});

describe('isQuestionListNavKey', () => {
  it('accepts only the list keys', () => {
    expect(isQuestionListNavKey('ArrowDown')).toBe(true);
    expect(isQuestionListNavKey('End')).toBe(true);
    expect(isQuestionListNavKey('Enter')).toBe(false);
    expect(isQuestionListNavKey('Tab')).toBe(false);
  });
});

describe('nextPartTabIndex', () => {
  it('moves right and left, wrapping round', () => {
    expect(nextPartTabIndex('ArrowRight', 0, 3)).toBe(1);
    expect(nextPartTabIndex('ArrowRight', 2, 3)).toBe(0);
    expect(nextPartTabIndex('ArrowLeft', 0, 3)).toBe(2);
    expect(nextPartTabIndex('ArrowLeft', 1, 3)).toBe(0);
  });

  it('jumps to the first and last part', () => {
    expect(nextPartTabIndex('Home', 2, 3)).toBe(0);
    expect(nextPartTabIndex('End', 0, 3)).toBe(2);
  });

  it('returns -1 with no parts', () => {
    expect(nextPartTabIndex('ArrowRight', 0, 0)).toBe(-1);
  });
});

describe('isPartTabNavKey', () => {
  it('accepts only the tab keys', () => {
    expect(isPartTabNavKey('ArrowLeft')).toBe(true);
    expect(isPartTabNavKey('Home')).toBe(true);
    expect(isPartTabNavKey('ArrowDown')).toBe(false);
  });
});
