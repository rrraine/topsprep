import { describe, expect, it } from 'vitest';
import {
  buildLibraryOverview,
  domainDisplayName,
  topicDescription,
  sectionDisplayName,
  topicDisplayNum,
  type RawLibraryTopic,
} from './library-overview.util.js';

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
    subtopicNames: [],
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

  it('reports pct as the share of questions answered, weighted by question count', () => {
    const item = (id: string): RawLibraryTopic['items'][number] => ({
      id,
      questionCode: null,
      type: 'multiple-choice',
      question: id,
      createdAt: new Date(0),
    });
    const overview = buildLibraryOverview(
      [
        topic({ topicId: 't1', items: [item('a'), item('b'), item('c'), item('d')] }),
        topic({ topicId: 't2', topicCode: '1.1.2.1', items: [item('e')] }),
      ],
      // A self-assessed answer (null) still counts as answered.
      new Map<string, boolean | null>([
        ['a', true],
        ['b', null],
        ['e', false],
      ]),
    );

    const section = overview.domains[0]!.sections[0]!;
    expect(section.subtopics[0]?.pct).toBe(50);
    expect(section.subtopics[1]?.pct).toBe(100);
    // 3 of 5 questions — not the 75% an unweighted average of 50 and 100 would give.
    expect(section.pct).toBe(60);
    expect(overview.domains[0]?.pct).toBe(60);
  });

  it('leaves pct null at every level when there are no questions', () => {
    const overview = buildLibraryOverview([topic()], new Map());

    expect(overview.domains[0]?.sections[0]?.subtopics[0]?.pct).toBeNull();
    expect(overview.domains[0]?.sections[0]?.pct).toBeNull();
    expect(overview.domains[0]?.pct).toBeNull();
  });
});

describe('library display names', () => {
  it('shows a topic code as its number, without the slug', () => {
    expect(topicDisplayNum('1.1.1__BACKGROUND_TO_AND_PURPOSE_OF_SOFTWARE_ENGINEERING')).toBe(
      '1.1.1',
    );
    expect(topicDisplayNum('1.1.2.1')).toBe('1.1.2.1');
  });

  it('drops the domain code the name repeats', () => {
    expect(domainDisplayName('M1', 'M1 Software Development')).toBe('Software Development');
    expect(domainDisplayName('M1', 'Software Development')).toBe('Software Development');
    expect(domainDisplayName('M1', 'M10 Something Else')).toBe('M10 Something Else');
  });

  it('drops the section number the name repeats', () => {
    expect(sectionDisplayName('1.1', '1.1 Software Fundamentals')).toBe('Software Fundamentals');
    expect(sectionDisplayName('1.1', 'Software Fundamentals')).toBe('Software Fundamentals');
    expect(sectionDisplayName('1.1', '1.10 Something Else')).toBe('1.10 Something Else');
  });

  it('applies both when building the overview', () => {
    const overview = buildLibraryOverview(
      [
        topic({
          topicId: 't1',
          topicCode: '1.1.1__SOFTWARE_REUSE',
          sectionCode: '1.1',
          sectionName: '1.1 Software Fundamentals',
          areaName: 'M1 Software Development',
        }),
      ],
      new Map(),
    );
    expect(overview.domains[0]!.name).toBe('Software Development');
    const section = overview.domains[0]!.sections[0]!;
    expect(section.num).toBe('1.1');
    expect(section.name).toBe('Software Fundamentals');
    expect(section.subtopics[0]!.num).toBe('1.1.1');
  });
});

describe('topicDescription', () => {
  it('is empty when the topic has no subtopics', () => {
    expect(topicDescription([])).toBe('');
  });

  it('lists up to three subtopic names', () => {
    expect(topicDescription(['A', 'B'])).toBe('Covers: A, B');
    expect(topicDescription(['A', 'B', 'C'])).toBe('Covers: A, B, C');
  });

  it('collapses the rest into "+N more"', () => {
    expect(topicDescription(['A', 'B', 'C', 'D', 'E'])).toBe('Covers: A, B, C +2 more');
  });
});
