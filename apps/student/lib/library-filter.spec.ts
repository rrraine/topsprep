import type {
  LibraryDomain,
  LibraryQuestion,
  LibrarySection,
  LibrarySubtopic,
} from '@topsprep/types';
import { describe, expect, it } from 'vitest';
import {
  autoOpenSectionIds,
  autoOpenSubtopicIds,
  countDomainMatches,
  highlightRanges,
  pickAutoSwitchDomain,
  questionMatches,
  questionMatchesKeyword,
  questionMatchesType,
} from './library-filter.js';

function question(overrides: Partial<LibraryQuestion> = {}): LibraryQuestion {
  return {
    id: 'q1',
    num: '1.1.1.1-01',
    type: 'multiple-choice',
    text: 'What is encapsulation?',
    lastResult: 'none',
    ...overrides,
  };
}

function subtopic(overrides: Partial<LibrarySubtopic> = {}): LibrarySubtopic {
  return {
    id: 'sub1',
    num: '1.1.1.1',
    name: 'Intro to Software Engineering',
    desc: '',
    pct: null,
    questions: [question()],
    ...overrides,
  };
}

function section(overrides: Partial<LibrarySection> = {}): LibrarySection {
  return {
    id: 'sec1',
    num: '1.1',
    name: 'Software Fundamentals',
    desc: '',
    pct: null,
    subtopics: [subtopic()],
    ...overrides,
  };
}

function domain(overrides: Partial<LibraryDomain> = {}): LibraryDomain {
  return {
    code: 'M1',
    name: 'Software Development',
    pct: null,
    sections: [section()],
    ...overrides,
  };
}

describe('highlightRanges', () => {
  it('finds every case-insensitive occurrence', () => {
    expect(highlightRanges('Loop the Loop', 'loop')).toEqual([
      { start: 0, end: 4 },
      { start: 9, end: 13 },
    ]);
  });

  it('returns nothing for an empty keyword', () => {
    expect(highlightRanges('anything', '')).toEqual([]);
  });

  it('returns nothing when there is no match', () => {
    expect(highlightRanges('anything', 'zzz')).toEqual([]);
  });
});

describe('questionMatchesKeyword', () => {
  const sec = section();
  const sub = subtopic();

  it('is always true for an empty keyword', () => {
    expect(questionMatchesKeyword(question(), sec, sub, '')).toBe(true);
  });

  it('matches on the question text', () => {
    expect(questionMatchesKeyword(question({ text: 'What is a stack?' }), sec, sub, 'stack')).toBe(
      true,
    );
  });

  it('matches on the question number', () => {
    expect(questionMatchesKeyword(question({ num: '1.1.1.1-03' }), sec, sub, '1.1.1.1-03')).toBe(
      true,
    );
  });

  it('inherits a match from the Section name, per README "a section or subtopic name match includes all of its questions"', () => {
    const q = question({ text: 'totally unrelated text' });
    expect(
      questionMatchesKeyword(q, section({ name: 'Software Fundamentals' }), sub, 'fundamentals'),
    ).toBe(true);
  });

  it('inherits a match from the Subtopic name', () => {
    const q = question({ text: 'totally unrelated text' });
    expect(
      questionMatchesKeyword(
        q,
        sec,
        subtopic({ name: 'Intro to Software Engineering' }),
        'engineering',
      ),
    ).toBe(true);
  });

  it('does not match when the keyword appears nowhere', () => {
    expect(questionMatchesKeyword(question({ text: 'abc' }), sec, sub, 'zzz')).toBe(false);
  });
});

describe('questionMatchesType', () => {
  it('"all" matches every type', () => {
    expect(questionMatchesType(question({ type: 'critical-thinking' }), 'all')).toBe(true);
  });

  it('matches only the selected type', () => {
    expect(questionMatchesType(question({ type: 'short-answer' }), 'short-answer')).toBe(true);
    expect(questionMatchesType(question({ type: 'short-answer' }), 'description')).toBe(false);
  });
});

describe('questionMatches (keyword AND type, "stacked")', () => {
  it('requires both the keyword and the type filter to pass', () => {
    const sec = section();
    const sub = subtopic();
    const q = question({ text: 'about recursion', type: 'description' });

    expect(questionMatches(q, sec, sub, 'recursion', 'all')).toBe(true);
    expect(questionMatches(q, sec, sub, 'recursion', 'description')).toBe(true);
    expect(questionMatches(q, sec, sub, 'recursion', 'multiple-choice')).toBe(false);
    expect(questionMatches(q, sec, sub, 'zzz', 'description')).toBe(false);
  });
});

describe('countDomainMatches', () => {
  it('counts across every section and subtopic', () => {
    const dom = domain({
      sections: [
        section({
          subtopics: [
            subtopic({
              questions: [question({ text: 'recursion basics' }), question({ text: 'loops' })],
            }),
          ],
        }),
        section({
          id: 'sec2',
          subtopics: [subtopic({ id: 'sub2', questions: [question({ text: 'recursion depth' })] })],
        }),
      ],
    });

    expect(countDomainMatches(dom, 'recursion', 'all')).toBe(2);
    expect(countDomainMatches(dom, '', 'all')).toBe(3);
  });
});

describe('pickAutoSwitchDomain', () => {
  const matching = domain({
    code: 'M4',
    sections: [
      section({ subtopics: [subtopic({ questions: [question({ text: 'unit testing' })] })] }),
    ],
  });
  const empty = domain({ code: 'M1' });
  const domains = [empty, domain({ code: 'M2' }), domain({ code: 'M3' }), matching];

  it('stays put and returns no jump note when the current domain already has matches', () => {
    const result = pickAutoSwitchDomain([matching, empty], 'M4', 'unit testing', 'all');
    expect(result).toEqual({ domainCode: 'M4', jumpNote: null });
  });

  it('switches to the first domain with a match and names both in the jump note', () => {
    const result = pickAutoSwitchDomain(domains, 'M1', 'unit testing', 'all');
    expect(result).toEqual({ domainCode: 'M4', jumpNote: 'No matches in M1 · showing M4' });
  });

  it('never switches when there is no keyword', () => {
    const result = pickAutoSwitchDomain(domains, 'M1', '', 'all');
    expect(result).toEqual({ domainCode: 'M1', jumpNote: null });
  });

  it('stays put when nothing anywhere matches (the empty state handles it instead)', () => {
    const result = pickAutoSwitchDomain(domains, 'M1', 'xyzxyz-nomatch', 'all');
    expect(result).toEqual({ domainCode: 'M1', jumpNote: null });
  });
});

describe('autoOpenSectionIds / autoOpenSubtopicIds', () => {
  it('opens only the sections/subtopics containing a match', () => {
    const dom = domain({
      sections: [
        section({
          id: 'sec1',
          subtopics: [
            subtopic({ id: 'sub1', questions: [question({ text: 'recursion' })] }),
            subtopic({ id: 'sub2', questions: [question({ text: 'loops' })] }),
          ],
        }),
        section({
          id: 'sec2',
          subtopics: [subtopic({ id: 'sub3', questions: [question({ text: 'arrays' })] })],
        }),
      ],
    });

    expect(autoOpenSectionIds(dom, 'recursion', 'all')).toEqual(new Set(['sec1']));
    expect(autoOpenSubtopicIds(dom, 'recursion', 'all')).toEqual(new Set(['sub1']));
  });
});
