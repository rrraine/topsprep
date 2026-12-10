import type { ContentBankItem } from '@topsprep/types';
import { contentBankItemsToCsv, toCsvCell } from './content-bank-csv.util.js';

const item = (over: Partial<ContentBankItem>): ContentBankItem => ({
  id: 'q1',
  question: 'What is SQL?',
  topic: 'Databases',
  type: 'multiple-choice',
  status: 'published',
  lastUpdated: '2026-12-01T00:00:00.000Z',
  ...over,
});

describe('toCsvCell', () => {
  it('quotes commas, quotes and line breaks, doubling inner quotes', () => {
    expect(toCsvCell('a,b')).toBe('"a,b"');
    expect(toCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(toCsvCell('two\nlines')).toBe('"two\nlines"');
    expect(toCsvCell('plain')).toBe('plain');
  });

  it('defuses cells a spreadsheet would run as a formula', () => {
    expect(toCsvCell('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(toCsvCell('@cmd')).toBe("'@cmd");
    expect(toCsvCell('-1+1')).toBe("'-1+1");
  });
});

describe('contentBankItemsToCsv', () => {
  it('writes a header row and one line per question', () => {
    const csv = contentBankItemsToCsv([item({}), item({ id: 'q2', practicalKind: 'ERD' })]);
    const lines = csv.trimEnd().split('\r\n');
    expect(lines[0]).toBe('Question,Topic,Type,Status,Practical,Last updated,Id');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toBe(
      'What is SQL?,Databases,multiple-choice,published,,2026-12-01T00:00:00.000Z,q1',
    );
    expect(lines[2]).toContain(',ERD,');
  });

  it('is just the header when nothing matches', () => {
    expect(contentBankItemsToCsv([])).toBe(
      'Question,Topic,Type,Status,Practical,Last updated,Id\r\n',
    );
  });
});
