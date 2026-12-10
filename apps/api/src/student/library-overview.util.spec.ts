import { describe, expect, it } from 'vitest';
import {
  buildLibraryOverview,
  buildLibraryTopicQuestionsPage,
  domainDisplayName,
  libraryPercentByTopic,
  sectionDisplayName,
  topicDisplayNum,
  type RawLibraryTopic,
} from './library-overview.util.js';
import type { RawLibraryItem } from '../content-bank/index.js';

function topic(overrides: Partial<RawLibraryTopic> = {}): RawLibraryTopic {
  return {
    topicId: 't1',
    topicName: 'Intro to Software Engineering',
    topicCode: '1.1.1',
    sectionId: 's1',
    sectionName: 'Software Fundamentals',
    sectionCode: '1.1',
    sectionDescription: '',
    areaCode: 'M1',
    areaName: 'Software Development',
    subsectionDescription: '',
    items: [],
    ...overrides,
  };
}

describe('buildLibraryOverview', () => {
  it('groups topics into their Area/Section, flattening the Subsection layer', () => {
    const overview = buildLibraryOverview(
      [
        topic(),
        topic({ topicId: 't2', topicName: 'Software Process Models' }),
        topic({
          topicId: 't3',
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

  it("carries the parent Subsection's description through as the Subtopic's desc", () => {
    const overview = buildLibraryOverview(
      [topic({ subsectionDescription: '**Software Fundamentals** introduces...' })],
      new Map(),
      new Map(),
    );

    expect(overview.domains[0]?.sections[0]?.subtopics[0]?.desc).toBe(
      '**Software Fundamentals** introduces...',
    );
  });

  it('numbers a topic/question by its syllabus code, "<topic code>-NN"', () => {
    const overview = buildLibraryOverview(
      [
        topic({
          items: [
            { id: 'i1', type: 'multiple-choice', question: 'Q1', createdAt: new Date(0) },
            { id: 'i2', type: 'short-answer', question: 'Q2', createdAt: new Date(1) },
            { id: 'i3', type: 'description', question: 'Q3', createdAt: new Date(2) },
          ],
        }),
      ],
      new Map(),
      new Map(),
    );

    const subtopic = overview.domains[0]!.sections[0]!.subtopics[0]!;
    expect(subtopic.num).toBe('1.1.1');
    expect(subtopic.questions[0]?.num).toBe('1.1.1-01');
    expect(subtopic.questions[1]?.num).toBe('1.1.1-02');
    expect(subtopic.questions[2]?.num).toBe('1.1.1-03');
  });

  it('maps isCorrect to the three lastResult states, defaulting to "none"', () => {
    const overview = buildLibraryOverview(
      [
        topic({
          items: [
            { id: 'i1', type: 'multiple-choice', question: 'Q1', createdAt: new Date(0) },
            { id: 'i2', type: 'multiple-choice', question: 'Q2', createdAt: new Date(1) },
            { id: 'i3', type: 'multiple-choice', question: 'Q3', createdAt: new Date(2) },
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
      [topic({ topicId: 't1' }), topic({ topicId: 't2', topicCode: '1.1.2' })],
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
      new Map(),
    );
    expect(overview.domains[0]!.name).toBe('Software Development');
    const section = overview.domains[0]!.sections[0]!;
    expect(section.num).toBe('1.1');
    expect(section.name).toBe('Software Fundamentals');
    expect(section.subtopics[0]!.num).toBe('1.1.1');
  });
});

describe('buildLibraryTopicQuestionsPage', () => {
  function item(overrides: Partial<RawLibraryItem> = {}): RawLibraryItem {
    return {
      id: 'i1',
      type: 'multiple-choice',
      question: 'Q',
      createdAt: new Date(0),
      ...overrides,
    };
  }

  it('numbers items from the page offset, not restarting at 1 on later pages', () => {
    const page2 = buildLibraryTopicQuestionsPage(
      '1.1.1__SOFTWARE_REUSE',
      2,
      10,
      [item({ id: 'i11' }), item({ id: 'i12' })],
      12,
      new Map(),
    );

    expect(page2.items[0]?.num).toBe('1.1.1-11');
    expect(page2.items[1]?.num).toBe('1.1.1-12');
    expect(page2.total).toBe(12);
  });

  it('overlays lastResult per item, defaulting to "none"', () => {
    const page = buildLibraryTopicQuestionsPage(
      '1.1.1',
      1,
      10,
      [item({ id: 'i1' }), item({ id: 'i2' }), item({ id: 'i3' })],
      3,
      new Map([
        ['i1', true],
        ['i2', false],
      ]),
    );

    expect(page.items[0]?.lastResult).toBe('correct');
    expect(page.items[1]?.lastResult).toBe('wrong');
    expect(page.items[2]?.lastResult).toBe('none');
  });
});

describe('libraryPercentByTopic', () => {
  it('ignores pre-assessment seeds (0 answers) so a first-time student shows nothing', () => {
    const map = libraryPercentByTopic([
      { topicId: 't1', estimate: 0.4, observationCount: 0 },
      { topicId: 't2', estimate: 0.7, observationCount: 0 },
    ]);
    expect(map.size).toBe(0);
  });

  it('keeps a topic only once it has at least one answer', () => {
    const map = libraryPercentByTopic([
      { topicId: 't1', estimate: 0.4, observationCount: 0 },
      { topicId: 't2', estimate: 0.666, observationCount: 3 },
    ]);
    expect(map.get('t1')).toBeUndefined();
    expect(map.get('t2')).toBe(67);
  });
});
