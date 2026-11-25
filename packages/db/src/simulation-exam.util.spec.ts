import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  isAllowedInputPath,
  slugifyExamName,
  validateSimulationExam,
  type SimulationExamDeps,
} from './simulation-exam.util.js';

// Every question below is an invented placeholder — never real exam content.
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
const JPG = Buffer.from('ffd8ffe000104a464946', 'hex');

function deps(overrides: Partial<SimulationExamDeps> = {}): SimulationExamDeps {
  return {
    baseDir: resolve('/private'),
    topicCodes: new Set(['1.1.1.1', '2.2.2.2']),
    readFile: (path) => (path.endsWith('fig.png') ? PNG : path.endsWith('fig.jpg') ? JPG : null),
    readExistingImage: () => null,
    ...overrides,
  };
}

function mcq(position: number, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    position,
    points: 20,
    topicCode: '1.1.1.1',
    type: 'multiple-choice',
    question: `Placeholder question ${position}?`,
    options: ['Alpha', 'Beta', 'Gamma'],
    correctAnswer: 'Beta',
    ...extra,
  };
}

function file(items: unknown[], name = 'Sample Paper'): unknown {
  return { name, items };
}

function errorsOf(json: unknown, d = deps()): string[] {
  const result = validateSimulationExam(json, d);
  return result.ok ? [] : result.errors;
}

describe('validateSimulationExam', () => {
  it('accepts a valid paper covering every item type and maps child rows', () => {
    const result = validateSimulationExam(
      file([
        mcq(1),
        {
          position: 2,
          points: 10,
          topicCode: '2.2.2.2',
          type: 'short-answer',
          question: 'Name the placeholder ___.',
          shortAnswer: { answers: ['x'] },
        },
        {
          position: 3,
          points: 50,
          topicCode: '1.1.1.1',
          type: 'description',
          question: 'Intro\n///SUBQUESTIONS\n///(1) First?\n///(2) Second?',
          description: { modelAnswerText: 'Question 1: a\n\nQuestion 2: b' },
        },
        {
          position: 4,
          points: 40,
          topicCode: '1.1.1.1',
          type: 'critical-thinking',
          question: 'Study [Context] and reason.',
          criticalThinking: { modelAnswerText: 'Because.' },
          criticalThinkingScore: 40,
          context: { type: 'image', sourceFile: 'fig.png', altText: 'A placeholder figure' },
        },
      ]),
      deps(),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.exam.name).toBe('Sample Paper');
    expect(result.exam.items.map((item) => item.points)).toEqual([20, 10, 50, 40]);
    expect(result.exam.items[0]?.rows.mcqOption).toEqual({
      options: ['Alpha', 'Beta', 'Gamma'],
      correctAnswer: ['Beta'],
    });
    expect(result.exam.items[2]?.rows.modelAnswer?.modelText).toEqual(['a', 'b']);
    const image = result.exam.items[3]?.image;
    expect(image?.targetName).toBe('simulation-sample-paper-4.png');
    expect(result.exam.items[3]?.rows.contextBlock).toEqual({
      contextType: 'IMAGE',
      image: {
        create: {
          imagePath: '/question-images/simulation-sample-paper-4.png',
          altText: 'A placeholder figure',
        },
      },
    });
  });

  it('accepts a text context and a jpg image', () => {
    const result = validateSimulationExam(
      file([
        mcq(1, { question: 'Read [Context].', context: { type: 'text', text: 'Some text' } }),
        mcq(2, {
          question: 'See [Context].',
          context: { type: 'image', sourceFile: 'fig.jpg', altText: 'Alt' },
        }),
      ]),
      deps(),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.exam.items[1]?.image?.targetName).toMatch(/\.jpg$/);
  });

  it('reports an empty name and an empty item list', () => {
    expect(errorsOf({ name: '  ', items: [] }).join('\n')).toMatch(/name/);
    expect(errorsOf({ name: 'X', items: [] }).join('\n')).toMatch(/at least one item/);
  });

  it('reports duplicate, missing and non-contiguous positions', () => {
    expect(errorsOf(file([mcq(1), mcq(1)])).join('\n')).toMatch(/duplicate position 1/);
    expect(errorsOf(file([mcq(1), mcq(3)])).join('\n')).toMatch(/contiguous/);
    expect(errorsOf(file([mcq(2), mcq(3)])).join('\n')).toMatch(/contiguous/);
    expect(errorsOf(file([{ ...mcq(1), position: undefined }])).join('\n')).toMatch(/position/);
  });

  it('rejects non-positive and non-integer points', () => {
    expect(errorsOf(file([mcq(1, { points: 0 })])).join('\n')).toMatch(/points/);
    expect(errorsOf(file([mcq(1, { points: -5 })])).join('\n')).toMatch(/points/);
    expect(errorsOf(file([mcq(1, { points: 2.5 })])).join('\n')).toMatch(/points/);
    expect(errorsOf(file([mcq(1, { points: '20' })])).join('\n')).toMatch(/points/);
  });

  it('rejects an unknown topic code', () => {
    expect(errorsOf(file([mcq(1, { topicCode: '9.9.9.9' })])).join('\n')).toMatch(/9\.9\.9\.9/);
  });

  it('rejects an unknown type and fields that belong to another type', () => {
    expect(errorsOf(file([mcq(1, { type: 'essay' })])).join('\n')).toMatch(/type/);
    expect(errorsOf(file([mcq(1, { shortAnswer: { answers: ['x'] } })])).join('\n')).toMatch(
      /shortAnswer.*not allowed|not allowed.*shortAnswer/,
    );
  });

  it('rejects an MCQ whose correct answer is not among the options', () => {
    expect(errorsOf(file([mcq(1, { correctAnswer: 'Delta' })])).join('\n')).toMatch(
      /correctAnswer/,
    );
  });

  it('rejects a short answer with no answers', () => {
    const item = {
      position: 1,
      points: 10,
      topicCode: '1.1.1.1',
      type: 'short-answer',
      question: 'Fill ___.',
      shortAnswer: { answers: [] },
    };
    expect(errorsOf(file([item])).join('\n')).toMatch(/shortAnswer/);
  });

  it('rejects sub-question markers that do not match the model answer parts', () => {
    const item = {
      position: 1,
      points: 50,
      topicCode: '1.1.1.1',
      type: 'description',
      question: 'Intro\n///SUBQUESTIONS\n///(1) A?\n///(2) B?',
      description: { modelAnswerText: 'Question 1: only one part' },
    };
    expect(errorsOf(file([item])).join('\n')).toMatch(/sub-questions/);
  });

  it('rejects a context without [Context] in the question, and the reverse', () => {
    expect(errorsOf(file([mcq(1, { context: { type: 'text', text: 'ctx' } })])).join('\n')).toMatch(
      /\[Context\]/,
    );
    expect(errorsOf(file([mcq(1, { question: 'Refers to [Context]?' })])).join('\n')).toMatch(
      /\[Context\]/,
    );
  });

  it('rejects an image source that is missing or not PNG/JPG', () => {
    const image = (sourceFile: string): Record<string, unknown> =>
      mcq(1, {
        question: 'See [Context].',
        context: { type: 'image', sourceFile, altText: 'Alt' },
      });
    expect(errorsOf(file([image('nope.png')])).join('\n')).toMatch(/not found/);
    expect(
      errorsOf(file([image('fig.png')]), deps({ readFile: () => Buffer.from('GIF89a') })).join(
        '\n',
      ),
    ).toMatch(/PNG or JPG/);
    expect(
      errorsOf(
        file([
          mcq(1, { question: 'See [Context].', context: { type: 'image', sourceFile: 'fig.png' } }),
        ]),
      ).join('\n'),
    ).toMatch(/altText/);
  });

  it('refuses to overwrite a different existing image but accepts an identical one', () => {
    const item = mcq(1, {
      question: 'See [Context].',
      context: { type: 'image', sourceFile: 'fig.png', altText: 'Alt' },
    });
    expect(
      errorsOf(file([item]), deps({ readExistingImage: () => Buffer.from('different') })).join(
        '\n',
      ),
    ).toMatch(/already exists/);
    expect(errorsOf(file([item]), deps({ readExistingImage: () => PNG }))).toEqual([]);
  });

  it('reports all errors together', () => {
    const errors = errorsOf(
      file(
        [mcq(1, { points: 0 }), mcq(2, { topicCode: '0.0' }), mcq(4, { correctAnswer: 'Z' })],
        '',
      ),
    );
    expect(errors.length).toBeGreaterThanOrEqual(5);
  });
});

describe('validateSimulationExam: original question numbers', () => {
  const numbered = (position: number, number: number, part?: number): Record<string, unknown> =>
    mcq(position, { number, ...(part === undefined ? {} : { part }) });
  const plan = (items: unknown[]): { displayNumber: number; partNumber: number | null }[] => {
    const result = validateSimulationExam(file(items), deps());
    if (!result.ok) throw new Error(result.errors.join('; '));
    return result.exam.items.map(({ displayNumber, partNumber }) => ({
      displayNumber,
      partNumber,
    }));
  };

  it('defaults number to position with no part when no item carries one', () => {
    expect(plan([mcq(1), mcq(2), mcq(3)])).toEqual([
      { displayNumber: 1, partNumber: null },
      { displayNumber: 2, partNumber: null },
      { displayNumber: 3, partNumber: null },
    ]);
  });

  it('keeps number and part from the file, parts only on a multi-part number', () => {
    expect(
      plan([
        numbered(1, 1),
        numbered(2, 2, 1),
        numbered(3, 2, 2),
        numbered(4, 3),
        numbered(5, 4, 1),
        numbered(6, 4, 2),
        numbered(7, 4, 3),
      ]),
    ).toEqual([
      { displayNumber: 1, partNumber: null },
      { displayNumber: 2, partNumber: 1 },
      { displayNumber: 2, partNumber: 2 },
      { displayNumber: 3, partNumber: null },
      { displayNumber: 4, partNumber: 1 },
      { displayNumber: 4, partNumber: 2 },
      { displayNumber: 4, partNumber: 3 },
    ]);
  });

  it('rejects a bad number or part value', () => {
    expect(errorsOf(file([numbered(1, 0)])).join('\n')).toContain('number must be a whole number');
    expect(errorsOf(file([numbered(1, 1.5)])).join('\n')).toContain(
      'number must be a whole number',
    );
    expect(errorsOf(file([numbered(1, 1, 0)])).join('\n')).toContain('part must be a whole number');
    expect(errorsOf(file([mcq(1, { part: 1 })])).join('\n')).toContain('part needs a number');
  });

  it('requires every item to have a number once any item has one', () => {
    expect(errorsOf(file([numbered(1, 1), mcq(2)])).join('\n')).toContain(
      'number is required on every item',
    );
  });

  it('rejects numbers that go down, and a number that comes back after another', () => {
    expect(errorsOf(file([numbered(1, 1), numbered(2, 3), numbered(3, 2)])).join('\n')).toContain(
      'must not go down',
    );
    expect(
      errorsOf(file([numbered(1, 1, 1), numbered(2, 2), numbered(3, 1, 2)])).join('\n'),
    ).toContain('must sit next to each other');
  });

  it('rejects parts that are not exactly 1..k in order, and a part on a single item', () => {
    expect(errorsOf(file([numbered(1, 1, 1), numbered(2, 1, 3)])).join('\n')).toContain(
      'parts must be 1 to 2',
    );
    expect(errorsOf(file([numbered(1, 1, 2), numbered(2, 1, 1)])).join('\n')).toContain(
      'parts must be 1 to 2',
    );
    expect(errorsOf(file([numbered(1, 1, 1)])).join('\n')).toContain(
      'only one item, so it has no part',
    );
    expect(errorsOf(file([numbered(1, 1), numbered(2, 1)])).join('\n')).toContain(
      'parts must be 1 to 2',
    );
  });

  it('rejects numbers that skip or do not start at 1', () => {
    expect(errorsOf(file([numbered(1, 1), numbered(2, 3)])).join('\n')).toContain(
      'numbers must run 1 to 2 with none missing',
    );
    expect(errorsOf(file([numbered(1, 2), numbered(2, 3)])).join('\n')).toContain(
      'numbers must run 1 to 2 with none missing',
    );
  });
});

describe('slugifyExamName', () => {
  it('lowercases and hyphenates', () => {
    expect(slugifyExamName('  TOPCIT Sim #1!  ')).toBe('topcit-sim-1');
  });
});

describe('isAllowedInputPath', () => {
  const repo = resolve('/repo');
  it('allows the private seed folder and paths outside the repo', () => {
    expect(isAllowedInputPath(resolve(repo, 'packages/db/seed-data/private/x.json'), repo)).toBe(
      true,
    );
    expect(isAllowedInputPath(resolve('/elsewhere/x.json'), repo)).toBe(true);
  });
  it('refuses a path inside the repo but outside the private folder', () => {
    expect(isAllowedInputPath(resolve(repo, 'docs/x.json'), repo)).toBe(false);
    expect(isAllowedInputPath(resolve(repo, 'packages/db/seed-data/x.json'), repo)).toBe(false);
  });
});
