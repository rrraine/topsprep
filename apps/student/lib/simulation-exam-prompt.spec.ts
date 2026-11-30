import { describe, expect, it } from 'vitest';
import { splitPartPrompts } from './simulation-exam-prompt';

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
