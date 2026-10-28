import type { TopicSummary } from '../content-bank/index.js';
import { toContentDistribution } from './content-distribution.util.js';

function topic(id: string, code: string, name: string, itemCount: number): TopicSummary {
  return { id, code, name, domainCode: 'TECHNOLOGY', domainName: 'Technology', itemCount };
}

describe('toContentDistribution', () => {
  it('appends the syllabus number to topic names that repeat, keeping each row unique', () => {
    const rows = toContentDistribution([
      topic('t1', '1.4.1__REQUIREMENTS_MANAGEMENT', 'Requirements Management', 3),
      topic('t2', '4.5.1__REQUIREMENTS_MANAGEMENT', 'Requirements Management', 2),
      topic('t3', '2.1.1__DATABASE_DESIGN', 'Database Design', 5),
    ]);

    expect(rows).toEqual([
      { id: 't1', topic: 'Requirements Management (1.4.1)', count: 3 },
      { id: 't2', topic: 'Requirements Management (4.5.1)', count: 2 },
      { id: 't3', topic: 'Database Design', count: 5 },
    ]);
    expect(new Set(rows.map((row) => row.id)).size).toBe(rows.length);
  });

  it('drops topics without published items', () => {
    const rows = toContentDistribution([
      topic('t1', '2.1.1__DATABASE_DESIGN', 'Database Design', 0),
      topic('t2', '2.2.1__SQL', 'SQL', 4),
    ]);

    expect(rows).toEqual([{ id: 't2', topic: 'SQL', count: 4 }]);
  });

  it('still labels a repeated name with its number when its twin has no items', () => {
    const rows = toContentDistribution([
      topic('t1', '3.6.1__KEY_MANAGEMENT', 'Key Management', 1),
      topic('t2', '3.7.1__KEY_MANAGEMENT', 'Key Management', 0),
    ]);

    expect(rows).toEqual([{ id: 't1', topic: 'Key Management (3.6.1)', count: 1 }]);
  });
});
