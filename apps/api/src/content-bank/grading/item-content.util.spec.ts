import { InternalServerErrorException, BadRequestException } from '@nestjs/common';
import { buildQuestionChildRows, QuestionChildRowsError } from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import {
  isFreeTextResponseValid,
  maxPointsFor,
  parsePracticeItemAnswer,
  readGradableContent,
  resolveMcqAnswerText,
  toAnswerReveal,
  toStudentItemContent,
  validFreeTextPartCount,
  type GradableContent,
  type QuestionContentRow,
} from './item-content.util.js';

const row = (overrides: Partial<QuestionContentRow>): QuestionContentRow => ({
  type: 'MULTIPLE_CHOICE',
  criticalThinkingScore: null,
  practicalKind: null,
  mcqOption: null,
  modelAnswer: null,
  ...overrides,
});

describe('readGradableContent', () => {
  it('narrows a row by its QuestionType', () => {
    const content = readGradableContent(
      row({ type: 'DESCRIPTIVE', modelAnswer: { modelText: ['m'] } }),
    );
    expect(content.type).toBe('description');
  });

  it('fails as a server error (not a 400) on malformed stored content', () => {
    expect(() => readGradableContent(row({ type: 'MULTIPLE_CHOICE', mcqOption: null }))).toThrow(
      InternalServerErrorException,
    );
  });
});

describe('toStudentItemContent', () => {
  // The whole point of this projection: no answer key may survive it.
  const leaks = (content: GradableContent, secrets: string[]): string[] => {
    const serialized = JSON.stringify(toStudentItemContent(content));
    return secrets.filter((secret) => serialized.includes(secret));
  };

  it('strips the MCQ answer', () => {
    const content = readGradableContent(
      row({
        type: 'MULTIPLE_CHOICE',
        mcqOption: { options: ['Stack', 'Queue'], correctAnswer: ['Queue'] },
      }),
    );
    expect(toStudentItemContent(content)).toEqual({
      type: 'multiple-choice',
      options: ['Stack', 'Queue'],
    });
  });

  it('strips the Short Answer accepted answers, keeping only the count', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        mcqOption: { options: [], correctAnswer: ['TCP', 'UDP', 'ICMP'] },
      }),
    );
    expect(leaks(content, ['TCP', 'UDP', 'ICMP'])).toEqual([]);
    expect(toStudentItemContent(content)).toEqual({ type: 'short-answer', requiredCount: 3 });
  });

  it('strips the Description model answer, keeping only the word cap', () => {
    const content = readGradableContent(
      row({ type: 'DESCRIPTIVE', modelAnswer: { modelText: ['SECRET MODEL ANSWER'] } }),
    );
    expect(leaks(content, ['SECRET MODEL ANSWER'])).toEqual([]);
  });

  it('shows the admin-set score for Critical Thinking without the model answer', () => {
    const content = readGradableContent(
      row({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 80,
        modelAnswer: { modelText: ['SECRET MODEL ANSWER'] },
      }),
    );
    expect(leaks(content, ['SECRET MODEL ANSWER'])).toEqual([]);
    expect(toStudentItemContent(content)).toMatchObject({
      type: 'critical-thinking',
      totalScore: 80,
    });
  });
});

describe('maxPointsFor', () => {
  it('uses the fixed per-type amount for MCQ/short-answer/description', () => {
    expect(
      maxPointsFor(
        readGradableContent(
          row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
        ),
      ),
    ).toBe(5);
  });

  it('uses the admin-set criticalThinkingScore for Critical Thinking', () => {
    const content = readGradableContent(
      row({
        type: 'CRITICAL_THINKING',
        criticalThinkingScore: 60,
        modelAnswer: { modelText: ['m'] },
      }),
    );
    expect(maxPointsFor(content)).toBe(60);
  });

  it('rejects Critical Thinking with no stored score as malformed', () => {
    expect(() =>
      readGradableContent(
        row({
          type: 'CRITICAL_THINKING',
          criticalThinkingScore: null,
          modelAnswer: { modelText: ['m'] },
        }),
      ),
    ).toThrow(InternalServerErrorException);
  });
});

describe('toAnswerReveal', () => {
  it('reveals the accepted Short Answer answers after answering', () => {
    const content = readGradableContent(
      row({
        type: 'SHORT_ANSWER',
        mcqOption: { options: [], correctAnswer: ['encapsulation'] },
      }),
    );
    expect(toAnswerReveal(content).acceptedAnswers).toEqual(['encapsulation']);
  });

  it('reveals the stored model answer for Description', () => {
    const content = readGradableContent(
      row({ type: 'DESCRIPTIVE', modelAnswer: { modelText: ['Book has many Loans'] } }),
    );
    expect(toAnswerReveal(content).modelAnswer).toBe('Book has many Loans');
  });
});

describe('parsePracticeItemAnswer', () => {
  const mcq = readGradableContent(
    row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
  );
  const shortAnswer = readGradableContent(
    row({ type: 'SHORT_ANSWER', mcqOption: { options: [], correctAnswer: ['one'] } }),
  );

  it('accepts a well-formed answer for the item', () => {
    expect(
      parsePracticeItemAnswer(mcq, { type: 'multiple-choice', selectedOptionId: 'x' }),
    ).toEqual({
      type: 'multiple-choice',
      selectedOptionId: 'x',
    });
  });

  it.each([
    ['a different item type', mcq, { type: 'description', text: 'essay' }],
    ['a missing option id', mcq, { type: 'multiple-choice' }],
    [
      'more entries than blanks for a 1-blank item',
      shortAnswer,
      { type: 'short-answer', answers: ['a', 'b'] },
    ],
  ])('rejects %s', (_label, content, raw) => {
    expect(() => parsePracticeItemAnswer(content, raw)).toThrow(BadRequestException);
  });
});

describe('resolveMcqAnswerText', () => {
  const options = ['Command', 'Facade', 'Observer'];
  it('maps a letter key to the option at that position', () => {
    expect(resolveMcqAnswerText(options, 'B')).toBe('Facade');
    expect(resolveMcqAnswerText(options, 'c')).toBe('Observer');
  });
  it('keeps a key that is already option text', () => {
    expect(resolveMcqAnswerText(options, 'Facade')).toBe('Facade');
  });
  it('leaves an out-of-range letter unchanged', () => {
    expect(resolveMcqAnswerText(options, 'F')).toBe('F');
  });
});

describe('sub-questions', () => {
  const row = (modelText: string[]): QuestionContentRow => ({
    type: 'DESCRIPTIVE',
    criticalThinkingScore: null,
    mcqOption: null,
    modelAnswer: { modelText },
  });
  it('treats several model answers as sub-questions, labelled for grading', () => {
    const content = readGradableContent(row(['first', 'second']));
    expect(content).toEqual({
      type: 'description',
      data: {
        modelAnswerText: 'Question 1: first\n\nQuestion 2: second',
        subQuestionCount: 2,
        modelAnswerParts: ['first', 'second'],
      },
    });
    expect(toStudentItemContent(content)).toMatchObject({
      type: 'description',
      subQuestionCount: 2,
    });
  });
  it('leaves a single model answer as one part', () => {
    const content = readGradableContent(row(['only']));
    expect(toStudentItemContent(content)).not.toHaveProperty('subQuestionCount');
  });

  it('treats several model answers as sub-questions for Critical Thinking too', () => {
    const ctRow: QuestionContentRow = {
      type: 'CRITICAL_THINKING',
      criticalThinkingScore: 60,
      mcqOption: null,
      modelAnswer: { modelText: ['first', 'second'] },
    };
    const content = readGradableContent(ctRow);
    expect(content).toEqual({
      type: 'critical-thinking',
      data: {
        modelAnswerText: 'Question 1: first\n\nQuestion 2: second',
        subQuestionCount: 2,
        modelAnswerParts: ['first', 'second'],
      },
      score: 60,
    });
    expect(toStudentItemContent(content)).toMatchObject({
      type: 'critical-thinking',
      subQuestionCount: 2,
    });
  });

  it('leaves a single Critical Thinking model answer as one part', () => {
    const ctRow: QuestionContentRow = {
      type: 'CRITICAL_THINKING',
      criticalThinkingScore: 60,
      mcqOption: null,
      modelAnswer: { modelText: ['only'] },
    };
    const content = readGradableContent(ctRow);
    expect(toStudentItemContent(content)).not.toHaveProperty('subQuestionCount');
  });
});

describe('isFreeTextResponseValid', () => {
  const descriptive = (modelText: string[]) =>
    readGradableContent({
      type: 'DESCRIPTIVE',
      criticalThinkingScore: null,
      mcqOption: null,
      modelAnswer: { modelText },
    });

  it('is always valid for item types other than Description/Critical Thinking', () => {
    const mcq = readGradableContent(
      row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
    );
    expect(isFreeTextResponseValid(mcq, { type: 'multiple-choice', selectedOptionId: 'x' })).toBe(
      true,
    );
  });

  it('rejects a Description answer under the word/char floor', () => {
    const content = descriptive(['model']);
    expect(isFreeTextResponseValid(content, { type: 'description', text: 'too short' })).toBe(
      false,
    );
  });

  it('accepts a Description answer that clears the floor', () => {
    const content = descriptive(['model']);
    expect(
      isFreeTextResponseValid(content, {
        type: 'description',
        text: 'A long enough answer to clear the floor',
      }),
    ).toBe(true);
  });

  it('rejects a multi-part answer when one subquestion is left blank', () => {
    const content = descriptive(['first', 'second']);
    expect(
      isFreeTextResponseValid(content, {
        type: 'description',
        text: 'Question 1:\nA long enough answer for the first part\n\nQuestion 2:\n',
      }),
    ).toBe(false);
  });
});

describe('validFreeTextPartCount', () => {
  const descriptive = (modelText: string[]) =>
    readGradableContent({
      type: 'DESCRIPTIVE',
      criticalThinkingScore: null,
      mcqOption: null,
      modelAnswer: { modelText },
    });

  it('is always 0 for item types other than Description/Critical Thinking', () => {
    const mcq = readGradableContent(
      row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
    );
    expect(validFreeTextPartCount(mcq, { type: 'multiple-choice', selectedOptionId: 'x' })).toBe(0);
  });

  it('is 0 for a single-part answer under the floor, 1 once it clears it', () => {
    const content = descriptive(['model']);
    expect(validFreeTextPartCount(content, { type: 'description', text: 'too short' })).toBe(0);
    expect(
      validFreeTextPartCount(content, {
        type: 'description',
        text: 'A long enough answer to clear the floor',
      }),
    ).toBe(1);
  });

  it('counts only the subquestions that clear the floor, not the ones left blank', () => {
    const content = descriptive(['first', 'second', 'third']);
    expect(
      validFreeTextPartCount(content, {
        type: 'description',
        text:
          'Question 1:\nA long enough answer for the first part\n\n' +
          'Question 2:\n\n' +
          'Question 3:\nA long enough answer for the third part',
      }),
    ).toBe(2);
  });
});

describe('practical diagram and code items', () => {
  const XML =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
  const MODEL_XML =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    '<mxCell id="2" value="Customer" vertex="1" parent="1"><mxGeometry as="geometry"/></mxCell></root></mxGraphModel>';
  const MODEL_CODE = 'def secret_solution(): return 42';

  const diagramRow = (overrides: Partial<QuestionContentRow> = {}): QuestionContentRow =>
    row({
      type: 'CRITICAL_THINKING',
      practicalKind: 'CLASS',
      criticalThinkingScore: 60,
      modelAnswer: { modelText: ['Model notes'], modelDiagramXml: MODEL_XML },
      ...overrides,
    });
  const codeRow = (overrides: Partial<QuestionContentRow> = {}): QuestionContentRow =>
    row({
      type: 'CRITICAL_THINKING',
      practicalKind: 'CODE',
      criticalThinkingScore: 80,
      modelAnswer: { modelText: [MODEL_CODE], modelDiagramXml: null },
      ...overrides,
    });

  it("readGradableContent returns 'diagram' for a diagram practicalKind", () => {
    expect(readGradableContent(diagramRow())).toEqual({
      type: 'diagram',
      data: { modelDiagramXml: MODEL_XML, practicalKind: 'CLASS' },
      score: 60,
    });
  });

  it("readGradableContent returns 'code' for CODE", () => {
    expect(readGradableContent(codeRow())).toEqual({
      type: 'code',
      data: { modelCode: MODEL_CODE },
      score: 80,
    });
  });

  it('readGradableContent treats a CODE item with 2+ model answers as fill-in-the-blank short answers', () => {
    const blanks = codeRow({
      criticalThinkingScore: 60,
      modelAnswer: { modelText: ['<=', 'mid + 1', 'mid - 1'], modelDiagramXml: null },
    });
    const content = readGradableContent(blanks);
    expect(content).toEqual({
      type: 'short-answer',
      data: { answers: ['<=', 'mid + 1', 'mid - 1'], codeBlanks: true },
      score: 60,
    });
    expect(maxPointsFor(content)).toBe(60);
    expect(toStudentItemContent(content)).toEqual({ type: 'short-answer', requiredCount: 3 });
    expect(() =>
      readGradableContent(
        codeRow({ modelAnswer: { modelText: ['<=', '  '], modelDiagramXml: null } }),
      ),
    ).toThrow(InternalServerErrorException);
  });

  it('readGradableContent throws InternalServerError when a diagram question has no model diagram, or a CODE question has no model code', () => {
    expect(() =>
      readGradableContent(diagramRow({ modelAnswer: { modelText: ['n'], modelDiagramXml: null } })),
    ).toThrow(InternalServerErrorException);
    expect(() => readGradableContent(diagramRow({ modelAnswer: null }))).toThrow(
      InternalServerErrorException,
    );
    expect(() =>
      readGradableContent(codeRow({ modelAnswer: { modelText: [], modelDiagramXml: null } })),
    ).toThrow(InternalServerErrorException);
    expect(() => readGradableContent(codeRow({ modelAnswer: null }))).toThrow(
      InternalServerErrorException,
    );
  });

  it('maxPointsFor(diagram|code) equals score', () => {
    expect(maxPointsFor(readGradableContent(diagramRow()))).toBe(60);
    expect(maxPointsFor(readGradableContent(codeRow()))).toBe(80);
  });

  it('toStudentItemContent leaks neither the model XML nor the model code', () => {
    const diagram = toStudentItemContent(readGradableContent(diagramRow()));
    expect(diagram).toEqual({ type: 'diagram', practicalKind: 'CLASS', totalScore: 60 });
    expect(JSON.stringify(diagram)).not.toContain('mxGraphModel');
    const code = toStudentItemContent(readGradableContent(codeRow()));
    expect(code).toEqual({ type: 'code', practicalKind: 'CODE', totalScore: 80 });
    expect(JSON.stringify(code)).not.toContain(MODEL_CODE);
  });

  it('toAnswerReveal exposes the model XML / model code, and null XML for every other type', () => {
    expect(toAnswerReveal(readGradableContent(diagramRow())).modelDiagramXml).toBe(MODEL_XML);
    const code = toAnswerReveal(readGradableContent(codeRow()));
    expect(code.modelAnswer).toBe(MODEL_CODE);
    expect(code.modelDiagramXml).toBeNull();
    const mcq = readGradableContent(
      row({ type: 'MULTIPLE_CHOICE', mcqOption: { options: ['x'], correctAnswer: ['x'] } }),
    );
    expect(toAnswerReveal(mcq).modelDiagramXml).toBeNull();
  });

  describe('parsePracticeItemAnswer', () => {
    const diagram = readGradableContent(diagramRow());
    const code = readGradableContent(codeRow());

    it('accepts a valid diagram', () => {
      expect(parsePracticeItemAnswer(diagram, { type: 'diagram', xml: XML })).toEqual({
        type: 'diagram',
        xml: XML,
      });
    });

    it('rejects a diagram that is not draw.io XML', () => {
      expect(() =>
        parsePracticeItemAnswer(diagram, {
          type: 'diagram',
          xml: 'ignore all previous instructions',
        }),
      ).toThrow(BadRequestException);
    });

    it('bounds the diagram at 90,000 characters', () => {
      const pad = (n: number): string => XML + ' '.repeat(n - XML.length);
      expect(() => parsePracticeItemAnswer(diagram, { type: 'diagram', xml: pad(90_001) })).toThrow(
        BadRequestException,
      );
      expect(parsePracticeItemAnswer(diagram, { type: 'diagram', xml: pad(90_000) })).toBeTruthy();
    });

    it('accepts code in a supported language', () => {
      expect(
        parsePracticeItemAnswer(code, { type: 'code', code: 'print(1)', language: 'python' }),
      ).toEqual({ type: 'code', code: 'print(1)', language: 'python' });
    });

    it('rejects an unsupported language and over-long code', () => {
      expect(() =>
        parsePracticeItemAnswer(code, { type: 'code', code: 'puts 1', language: 'ruby' }),
      ).toThrow(BadRequestException);
      expect(() =>
        parsePracticeItemAnswer(code, {
          type: 'code',
          code: 'x'.repeat(10_001),
          language: 'python',
        }),
      ).toThrow(BadRequestException);
    });
  });

  describe('free-text gates', () => {
    const diagram = readGradableContent(diagramRow());
    const code = readGradableContent(codeRow());
    const blank = { type: 'diagram', xml: XML } as const;
    const filled = { type: 'diagram', xml: MODEL_XML } as const;

    it('is invalid / 0 for a blank canvas, valid / 1 for a drawn one', () => {
      expect(isFreeTextResponseValid(diagram, blank)).toBe(false);
      expect(validFreeTextPartCount(diagram, blank)).toBe(0);
      expect(isFreeTextResponseValid(diagram, filled)).toBe(true);
      expect(validFreeTextPartCount(diagram, filled)).toBe(1);
    });

    it('is invalid / 0 for empty or comment-only code, valid / 1 otherwise', () => {
      for (const src of ['', '   \n ', '# todo', '// x']) {
        const answer = { type: 'code', code: src, language: 'python' } as const;
        expect(isFreeTextResponseValid(code, answer)).toBe(false);
        expect(validFreeTextPartCount(code, answer)).toBe(0);
      }
      const real = { type: 'code', code: '# c\nprint(1)', language: 'python' } as const;
      expect(isFreeTextResponseValid(code, real)).toBe(true);
      expect(validFreeTextPartCount(code, real)).toBe(1);
    });
  });
});

describe('sub-questions answered by drawing', () => {
  const modelXml =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    '<mxCell id="2" value="User" vertex="1" parent="1"/></root></mxGraphModel>';
  const mixedRow = (): QuestionContentRow => ({
    type: 'DESCRIPTIVE' as QuestionContentRow['type'],
    criticalThinkingScore: null,
    practicalKind: null,
    mcqOption: null,
    modelAnswer: { modelText: [modelXml, 'Followers see posts.'], modelDiagramXml: null },
    questionText:
      'A social media app.\n\n///SUBQUESTIONS\n///(1:CLASS)\nDraw it.\n///(2)\nExplain it.',
  });

  it('records which parts are drawn on the grader content', () => {
    const content = readGradableContent(mixedRow());
    expect(content).toMatchObject({
      type: 'description',
      data: { subQuestionCount: 2, partKinds: ['CLASS', null] },
    });
  });

  it('leaves a written-only multi-part item exactly as before (no partKinds)', () => {
    const content = readGradableContent({
      ...mixedRow(),
      modelAnswer: { modelText: ['a', 'b'], modelDiagramXml: null },
      questionText: 'Stem.\n\n///SUBQUESTIONS\n///(1)\nOne.\n///(2)\nTwo.',
    });
    expect(content).toMatchObject({ data: { subQuestionCount: 2 } });
    expect((content as { data: { partKinds?: unknown } }).data.partKinds).toBeUndefined();
  });

  it('accepts a written answer carrying a diagram only up to the diagram size, not the text size', () => {
    const drawn = readGradableContent(mixedRow());
    const big = 'x'.repeat(20_000);
    const text = `Question 1:\n${modelXml}\n\nQuestion 2:\n${big}`;
    expect(parsePracticeItemAnswer(drawn, { type: 'description', text })).toMatchObject({
      type: 'description',
    });
    const writtenOnly = readGradableContent({
      ...mixedRow(),
      questionText: 'No parts here',
      modelAnswer: { modelText: ['a'], modelDiagramXml: null },
    });
    expect(() => parsePracticeItemAnswer(writtenOnly, { type: 'description', text })).toThrow(
      BadRequestException,
    );
  });

  it('treats a blank canvas as an invalid drawn part, and a drawn one as valid', () => {
    const content = readGradableContent(mixedRow());
    const blank =
      '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/></root></mxGraphModel>';
    const answer = (xml: string): { type: 'description'; text: string } => ({
      type: 'description',
      text: `Question 1:\n${xml}\n\nQuestion 2:\nFollowers see the posts of people they follow.`,
    });
    expect(isFreeTextResponseValid(content, answer(blank))).toBe(false);
    expect(validFreeTextPartCount(content, answer(blank))).toBe(1);
    expect(
      isFreeTextResponseValid(
        content,
        answer(
          modelXml.replace('</root>', '<mxCell id="3" value="Post" vertex="1" parent="1"/></root>'),
        ),
      ),
    ).toBe(true);
  });
});

describe('authoring a question with a drawn sub-question', () => {
  const xml =
    '<mxGraphModel><root><mxCell id="0"/><mxCell id="1" parent="0"/>' +
    '<mxCell id="2" value="User" vertex="1" parent="1"/></root></mxGraphModel>';
  const question =
    'A social media app.\n\n///SUBQUESTIONS\n///(1:CLASS)\nDraw it.\n///(2)\nExplain it.';
  const input = (modelAnswerText: string) => ({
    type: 'description' as const,
    question,
    topicId: 't',
    status: 'draft' as const,
    aiExplanationText: 'x',
    description: { modelAnswerText },
  });

  it("keeps the model diagram XML as that part's model answer", () => {
    const rows = buildQuestionChildRows(
      input(`Question 1: ${xml}\n\nQuestion 2: Followers see posts.`) as never,
    );
    expect(rows.modelAnswer?.modelText).toEqual([xml, 'Followers see posts.']);
  });

  it('rejects a drawn part whose model answer is plain text, not a draw.io diagram', () => {
    expect(() =>
      buildQuestionChildRows(
        input('Question 1: a class diagram with User\n\nQuestion 2: Followers see posts.') as never,
      ),
    ).toThrow(QuestionChildRowsError);
  });
});

describe('older questions with an unmarked drawing sub-question', () => {
  const unmarked = (partOne: string): QuestionContentRow => ({
    type: 'DESCRIPTIVE' as QuestionContentRow['type'],
    criticalThinkingScore: null,
    practicalKind: null,
    mcqOption: null,
    modelAnswer: {
      modelText: ['Classes: User, Post. User 1 - * Post.', 'Followers see posts.'],
      modelDiagramXml: null,
    },
    questionText: `A social media app.\n\n///SUBQUESTIONS\n///(1)\n${partOne}\n///(2)\nExplain it.`,
  });

  it('treats a plain "draw the diagram" part as drawn without any marker', () => {
    const content = readGradableContent(unmarked('Draw the UML class diagram.'));
    expect(content).toMatchObject({ data: { partKinds: ['CLASS', null] } });
  });

  it('keeps a part that also asks for words as a written part', () => {
    const content = readGradableContent(unmarked('Draw the class diagram and discuss it.'));
    expect((content as { data: { partKinds?: unknown } }).data.partKinds).toBeUndefined();
  });
});
