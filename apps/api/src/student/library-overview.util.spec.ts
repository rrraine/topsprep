import { describe, expect, it } from 'vitest';
import { buildLibraryOverview, type RawLibraryTopic } from './library-overview.util.js';

function topic(overrides: Partial<RawLibraryTopic> = {}): RawLibraryTopic {
  return {
    topicId: 't1',
    topicCode: '1.1.1.1',
    topicName: 'Intro to Software Engineering',
    sectionId: 's1',
    sectionCode: '1.1',
    sectionName: 'Software Fundamentals',
    areaCode: 'M1',
    areaName: 'Software Development',
    items: [],
    ...overrides,
  };
}

describe('buildLibraryOverview', () => {
  it('groups topics into their Area/Section, flattening the Subsection layer', () => {
    const overview = buildLibraryOverview(
      [
        topic(),
        topic({
          topicId: 't2',
          topicCode: '1.1.2.1',
          topicName: 'Software Process Models',
          sectionCode: '1.1',
        }),
        topic({
          topicId: 't3',
          topicCode: '1.2.1.1',
          topicName: 'Other section topic',
          sectionId: 's2',
          sectionCode: '1.2',
          sectionName: 'Requirements',
        }),
      ],
      new Map(),
      new Map(),
    );

    expect(overview.domains).toHaveLength(1);
    expect(overview.domains[0]?.code).toBe('M1');
    expect(overview.domains[0]?.sections).toHaveLength(2);
    expect(overview.domains[0]?.sections[0]?.subtopics).toHaveLength(2);
    expect(overview.domains[0]?.sections[0]?.subtopics.map((s) => s.id)).toEqual(['t1', 't2']);
    expect(overview.domains[0]?.sections[1]?.subtopics).toHaveLength(1);
  });

  it('numbers an item by its questionCode when present, else derives "<topic code>-NN"', () => {
    const overview = buildLibraryOverview(
      [
        topic({
          items: [
            {
              id: 'i1',
              questionCode: 'M1-1.1.1.1-001',
              type: 'multiple-choice',
              question: 'Q1',
              createdAt: new Date(0),
            },
            {
              id: 'i2',
              questionCode: null,
              type: 'short-answer',
              question: 'Q2',
              createdAt: new Date(1),
            },
            {
              id: 'i3',
              questionCode: null,
              type: 'description',
              question: 'Q3',
              createdAt: new Date(2),
            },
          ],
        }),
      ],
      new Map(),
      new Map(),
    );

    const questions = overview.domains[0]!.sections[0]!.subtopics[0]!.questions;
    expect(questions[0]?.num).toBe('M1-1.1.1.1-001');
    expect(questions[1]?.num).toBe('1.1.1.1-02');
    expect(questions[2]?.num).toBe('1.1.1.1-03');
  });

  it('maps isCorrect to the three lastResult states, defaulting to "none"', () => {
    const overview = buildLibraryOverview(
      [
        topic({
          items: [
            {
              id: 'i1',
              questionCode: null,
              type: 'multiple-choice',
              question: 'Q1',
              createdAt: new Date(0),
            },
            {
              id: 'i2',
              questionCode: null,
              type: 'multiple-choice',
              question: 'Q2',
              createdAt: new Date(1),
            },
            {
              id: 'i3',
              questionCode: null,
              type: 'multiple-choice',
              question: 'Q3',
              createdAt: new Date(2),
            },
          ],
        }),
      ],
      new Map(),
      new Map([
        ['i1', true],
        ['i2', false],
      ]),
    );

    const questions = overview.domains[0]!.sections[0]!.subtopics[0]!.questions;
    expect(questions[0]?.lastResult).toBe('correct');
    expect(questions[1]?.lastResult).toBe('wrong');
    expect(questions[2]?.lastResult).toBe('none');
  });

  it('rolls up Section/Domain pct as the average of known child pct, null when none practiced', () => {
    const overview = buildLibraryOverview(
      [topic({ topicId: 't1' }), topic({ topicId: 't2', topicCode: '1.1.2.1' })],
      new Map([
        ['t1', 80],
        ['t2', 40],
      ]),
      new Map(),
    );

    expect(overview.domains[0]?.sections[0]?.pct).toBe(60);
    expect(overview.domains[0]?.pct).toBe(60);
  });

  it('leaves pct null at every level when no topic has a mastery estimate', () => {
    const overview = buildLibraryOverview([topic()], new Map(), new Map());

    expect(overview.domains[0]?.sections[0]?.subtopics[0]?.pct).toBeNull();
    expect(overview.domains[0]?.sections[0]?.pct).toBeNull();
    expect(overview.domains[0]?.pct).toBeNull();
  });
});
