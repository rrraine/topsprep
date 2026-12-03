import { describe, expect, it } from 'vitest';
import {
  splitPromptForDisplay,
  splitSubQuestionPrompt,
  subQuestionKindsForDisplay,
} from './sub-question-prompt';

const MULTI_PART = [
  'A team reviews its release process. Answer the following questions.',
  '///SUBQUESTIONS',
  '///(1)',
  'Name one risk of the current process.',
  '///(2)',
  'Suggest one improvement.',
].join('\n');

describe('splitSubQuestionPrompt', () => {
  it('splits the stem from each part statement', () => {
    expect(splitSubQuestionPrompt(MULTI_PART)).toEqual({
      stem: 'A team reviews its release process. Answer the following questions.',
      parts: ['Name one risk of the current process.', 'Suggest one improvement.'],
    });
  });

  it('returns a prompt without the marker whole', () => {
    expect(splitSubQuestionPrompt('Plain question?')).toEqual({
      stem: 'Plain question?',
      parts: [],
    });
  });
});

describe('splitPromptForDisplay', () => {
  it('keeps every part statement out of the main box for a multi-part question', () => {
    const { stem, parts } = splitPromptForDisplay(MULTI_PART, 2);
    expect(stem).not.toContain('Name one risk');
    expect(stem).not.toContain('Suggest one improvement');
    expect(stem).not.toContain('///');
    expect(parts).toEqual(['Name one risk of the current process.', 'Suggest one improvement.']);
  });

  it('shows a multi-part question without statements as its stem only', () => {
    expect(splitPromptForDisplay('Answer the following questions.', 2)).toEqual({
      stem: 'Answer the following questions.',
      parts: [],
    });
  });

  it('folds a marker block back into the stem for a single-part question', () => {
    const { stem, parts } = splitPromptForDisplay(MULTI_PART, 1);
    expect(parts).toEqual([]);
    expect(stem).not.toContain('///');
    expect(stem).toContain('Suggest one improvement.');
  });

  it('moves "(a)/(b)/(c)" lines of an older multi-part prompt under their tabs', () => {
    const prompt = [
      'Answer all parts.',
      '',
      '(a) Identify two causes.',
      '(b) Propose one change',
      'for each cause.',
      '(c) State how you would verify it.',
    ].join('\n');
    expect(splitPromptForDisplay(prompt, 3)).toEqual({
      stem: 'Answer all parts.',
      parts: [
        'Identify two causes.',
        'Propose one change\nfor each cause.',
        'State how you would verify it.',
      ],
    });
  });

  it('splits numbered "1./2." lines too', () => {
    expect(splitPromptForDisplay('Read the case.\n1. First task.\n2. Second task.', 2)).toEqual({
      stem: 'Read the case.',
      parts: ['First task.', 'Second task.'],
    });
  });

  it('leaves the prompt whole when the labels do not match the part count', () => {
    const prompt = 'Intro.\n(a) Only one labelled line.';
    expect(splitPromptForDisplay(prompt, 2)).toEqual({ stem: prompt, parts: [] });
    const three = 'Intro.\n1. One.\n2. Two.\n3. Three.';
    expect(splitPromptForDisplay(three, 2)).toEqual({ stem: three, parts: [] });
  });

  it('never splits labelled lines of a single-part question', () => {
    const prompt = 'Intro.\n(a) One.\n(b) Two.';
    expect(splitPromptForDisplay(prompt, 1)).toEqual({ stem: prompt, parts: [] });
  });

  it('leaves an ordinary prompt unchanged', () => {
    expect(splitPromptForDisplay('Which layer routes packets?', 0)).toEqual({
      stem: 'Which layer routes packets?',
      parts: [],
    });
  });
});

const WITH_DIAGRAM_PART = [
  'A social media app has users who follow users, post posts and write comments.',
  '///SUBQUESTIONS',
  '///(1:CLASS)',
  'Draw the UML class diagram.',
  '///(2)',
  'Explain how the feed is built.',
].join('\n');

describe('sub-questions answered by drawing (///(n:KIND))', () => {
  it('still splits the stem and each statement, without the kind in the text', () => {
    expect(splitPromptForDisplay(WITH_DIAGRAM_PART, 2)).toEqual({
      stem: 'A social media app has users who follow users, post posts and write comments.',
      parts: ['Draw the UML class diagram.', 'Explain how the feed is built.'],
    });
  });

  it('reads which part is drawn, and as what', () => {
    expect(subQuestionKindsForDisplay(WITH_DIAGRAM_PART, 2)).toEqual(['CLASS', null]);
  });

  it('has no drawn parts for a written-only question', () => {
    expect(subQuestionKindsForDisplay(MULTI_PART, 2)).toEqual([]);
  });

  it('ignores an unknown or code kind, and a count that does not match', () => {
    const typo = WITH_DIAGRAM_PART.replace('CLASS', 'CLAS');
    expect(subQuestionKindsForDisplay(typo, 2)).toEqual([]);
    expect(subQuestionKindsForDisplay(WITH_DIAGRAM_PART.replace('CLASS', 'CODE'), 2)).toEqual([]);
    expect(subQuestionKindsForDisplay(WITH_DIAGRAM_PART, 3)).toEqual([]);
    expect(subQuestionKindsForDisplay(WITH_DIAGRAM_PART, 1)).toEqual([]);
  });
});
