import { describe, expect, it } from 'vitest';
import { splitPartPrompts, withPartPoints } from './simulation-exam-prompt';

describe('withPartPoints', () => {
  it('adds the points at the end of a sub-question that has none', () => {
    expect(withPartPoints('Enter the source code in ⓐ.', 10)).toBe(
      'Enter the source code in ⓐ. (10 points)',
    );
  });

  it('keeps one tag at the end when the text already ends with one', () => {
    expect(withPartPoints('Draw the diagram. (30 points)', 30)).toBe(
      'Draw the diagram. (30 points)',
    );
    expect(withPartPoints('Draw the diagram. (10 Points)', 30)).toBe(
      'Draw the diagram. (30 points)',
    );
  });

  it('moves a tag from the middle of the text to the end, on its own line after a list', () => {
    expect(withPartPoints('Do both of the following. (30 points)\n\n- First.\n- Second.', 30)).toBe(
      'Do both of the following.\n\n- First.\n- Second.\n\n(30 points)',
    );
  });

  it('says "1 point" for a single point and leaves the text alone for no points', () => {
    expect(withPartPoints('Name it.', 1)).toBe('Name it. (1 point)');
    expect(withPartPoints('Name it. (5 points)', 0)).toBe('Name it. (5 points)');
  });
});

describe('splitPartPrompts', () => {
  it('shows the shared introduction once and leaves each part its own text', () => {
    const intro = 'Read the [Context].\n\nAnswer the following question.';
    expect(
      splitPartPrompts([
        `${intro}\n\nFirst task.\n\n- detail`,
        `${intro}\n\nSecond task.`,
        `${intro}\n\nThird task.`,
      ]),
    ).toEqual({
      stem: intro,
      statements: ['First task.\n\n- detail', 'Second task.', 'Third task.'],
    });
  });

  it('shares only the opening paragraphs the parts really have in common', () => {
    expect(splitPartPrompts(['Intro.\n\nDraw A.', 'Intro.\n\nDraw B.\n\nOnly B.'])).toEqual({
      stem: 'Intro.',
      statements: ['Draw A.', 'Draw B.\n\nOnly B.'],
    });
  });

  it('has no stem when the parts share no opening paragraph', () => {
    expect(splitPartPrompts(['One.', 'Two.'])).toEqual({
      stem: '',
      statements: ['One.', 'Two.'],
    });
  });

  it('never leaves a part without text, even when the prompts are identical', () => {
    expect(splitPartPrompts(['Same.', 'Same.'])).toEqual({
      stem: '',
      statements: ['Same.', 'Same.'],
    });
    expect(splitPartPrompts(['Intro.\n\nA.', 'Intro.'])).toEqual({
      stem: '',
      statements: ['Intro.\n\nA.', 'Intro.'],
    });
  });

  it('returns a single prompt whole', () => {
    expect(splitPartPrompts(['Only one.\n\nTwo paragraphs.'])).toEqual({
      stem: '',
      statements: ['Only one.\n\nTwo paragraphs.'],
    });
  });
});
