import { describe, expect, it } from 'vitest';
import {
  remarkCircledLetters,
  remarkInlineCodeChips,
  splitCircledLetters,
  toStudentQuestionText,
} from './question-text';

describe('toStudentQuestionText', () => {
  it('shows [Example] instead of [Context]', () => {
    expect(toStudentQuestionText('Read the [Context] and the [Context] again.')).toBe(
      'Read the [Example] and the [Example] again.',
    );
  });
  it('leaves fenced code alone', () => {
    const text = 'See [Context]\n```\nx = "[Context]"\n```\nthen [Context]';
    expect(toStudentQuestionText(text)).toBe(
      'See [Example]\n```\nx = "[Context]"\n```\nthen [Example]',
    );
  });
  it('is a no-op without the token', () => {
    expect(toStudentQuestionText('plain')).toBe('plain');
  });
});

describe('splitCircledLetters', () => {
  it('splits upper and lower circled letters', () => {
    expect(splitCircledLetters('Pick Ⓐ or ⓑ.')).toEqual([
      { kind: 'text', value: 'Pick ' },
      { kind: 'circled', value: 'Ⓐ' },
      { kind: 'text', value: ' or ' },
      { kind: 'circled', value: 'ⓑ' },
      { kind: 'text', value: '.' },
    ]);
  });
  it('keeps adjacent circled letters separate', () => {
    expect(splitCircledLetters('ⒶⒷ').map((s) => s.value)).toEqual(['Ⓐ', 'Ⓑ']);
  });
  it('returns one text segment when there are none, none for empty', () => {
    expect(splitCircledLetters('abc')).toEqual([{ kind: 'text', value: 'abc' }]);
    expect(splitCircledLetters('')).toEqual([]);
  });
});

describe('remarkCircledLetters', () => {
  it('wraps text nodes but not code nodes', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'text', value: 'A Ⓐ b' }] },
        { type: 'code', value: 'Ⓐ' },
        { type: 'paragraph', children: [{ type: 'inlineCode', value: 'Ⓑ' }] },
      ],
    };
    remarkCircledLetters()(tree);
    const para = tree.children[0] as { children: { type: string; data?: unknown }[] };
    expect(para.children.map((c) => c.type)).toEqual(['text', 'emphasis', 'text']);
    expect((tree.children[1] as { value: string }).value).toBe('Ⓐ');
    expect((tree.children[2] as { children: { type: string }[] }).children[0]!.type).toBe(
      'inlineCode',
    );
  });
});

describe('remarkInlineCodeChips', () => {
  it('chips inline code but not fenced code', () => {
    const tree = {
      type: 'root',
      children: [
        { type: 'paragraph', children: [{ type: 'inlineCode', value: 'Value' }] },
        { type: 'code', value: 'x' },
      ],
    };
    remarkInlineCodeChips()(tree);
    expect((tree.children[0] as { children: { type: string }[] }).children[0]!.type).toBe(
      'emphasis',
    );
    expect(tree.children[1]!.type).toBe('code');
  });
});
