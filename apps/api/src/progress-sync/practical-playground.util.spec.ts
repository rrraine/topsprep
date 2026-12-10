import { describe, expect, it } from 'vitest';
import { withCodeBlankFirst } from './practical-playground.util.js';

const pool = [
  { id: 'diagram-1', codeBlank: false },
  { id: 'diagram-2', codeBlank: false },
  { id: 'code-full', codeBlank: false },
  { id: 'blank-1', codeBlank: true },
  { id: 'blank-2', codeBlank: true },
];
const blankIds = new Set(['blank-1', 'blank-2']);

describe('withCodeBlankFirst', () => {
  it('moves a fill-in-the-blank code item to the front of a fresh run', () => {
    const ordered = withCodeBlankFirst(pool, new Set(), blankIds, () => 0.9);
    expect(ordered.map((item) => item.id)).toEqual([
      'blank-2',
      'diagram-1',
      'diagram-2',
      'code-full',
      'blank-1',
    ]);
  });

  it('leaves the pool alone once one has been served or answered this session', () => {
    const rest = pool.filter((item) => item.id !== 'blank-1');
    expect(withCodeBlankFirst(rest, new Set(['blank-1']), blankIds, () => 0)).toBe(rest);
  });

  it('leaves the pool alone when the bank has none', () => {
    const noBlanks = pool.slice(0, 3);
    expect(withCodeBlankFirst(noBlanks, new Set(), new Set(), () => 0)).toBe(noBlanks);
  });
});
