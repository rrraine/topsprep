import request from 'supertest';
import { ContentBankService } from '../src/content-bank/index.js';
import {
  type E2eContext,
  type FixtureUser,
  bearer,
  createE2eApp,
  createVerifiedUser,
} from './helpers/e2e-app.js';

// Module D (Content Bank Browsing and Filtering): GET /admin/content-bank/items through the real
// HTTP stack and PostgreSQL. The dev database's content varies, so listing checks assert
// invariants (every row matches the filter, totals are consistent) rather than fixed rows.
// Case ids match docs/Final_Project_Documentation.pdf (E.1).
describe('Content bank listing (e2e)', () => {
  let ctx: E2eContext;
  let admin: FixtureUser;

  const list = (query = '') =>
    request(ctx.app.getHttpServer())
      .get(`/api/v1/admin/content-bank/items${query ? `?${query}` : ''}`)
      .set('Authorization', bearer(admin));

  beforeAll(async () => {
    ctx = await createE2eApp();
    admin = await createVerifiedUser(ctx, 'ADMIN');
  });

  afterAll(async () => {
    await ctx.prisma.user.deleteMany({ where: { id: admin.id } });
    await ctx.app.close();
  });

  it('rejects an unauthenticated caller with 401 and a student with 403', async () => {
    await request(ctx.app.getHttpServer()).get('/api/v1/admin/content-bank/items').expect(401);
    const student = await createVerifiedUser(ctx, 'STUDENT');
    try {
      await request(ctx.app.getHttpServer())
        .get('/api/v1/admin/content-bank/items')
        .set('Authorization', bearer(student))
        .expect(403);
    } finally {
      await ctx.prisma.user.delete({ where: { id: student.id } });
    }
  });

  it('CB-01 lists items with a total that is at least the page length', async () => {
    const res = await list().expect(200);
    expect(Array.isArray(res.body.items)).toBe(true);
    expect(res.body.total).toBeGreaterThanOrEqual(res.body.items.length);
  });

  it('CB-02 returns only published items for status=published', async () => {
    const res = await list('status=published').expect(200);
    for (const item of res.body.items) expect(item.status).toBe('published');
  });

  it('CB-03 returns only under-review items for status=under-review', async () => {
    const res = await list('status=under-review').expect(200);
    for (const item of res.body.items) expect(item.status).toBe('under-review');
  });

  it('CB-04 returns only rejected drafts (shown as "draft") for status=draft', async () => {
    const res = await list('status=draft').expect(200);
    for (const item of res.body.items) expect(item.status).toBe('draft');
  });

  it('CB-05 rejects status=approved because it is not a filter value', async () => {
    const res = await list('status=approved').expect(400);
    expect(JSON.stringify(res.body.message)).toContain(
      'status must be one of the following values',
    );
  });

  it('CB-06 returns only multiple-choice items for type=multiple-choice', async () => {
    const res = await list('type=multiple-choice').expect(200);
    for (const item of res.body.items) expect(item.type).toBe('multiple-choice');
  });

  it('CB-08 rejects an unknown type', async () => {
    await list('type=essay').expect(400);
  });

  it('CB-14 gives an empty list for an unknown topic', async () => {
    const res = await list('topic=Quantum%20Computing%20Nonexistent').expect(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.total).toBe(0);
  });

  it.each([
    ['CB-15', 'page=0', 'page must not be less than 1'],
    ['CB-19', 'pageSize=0', 'pageSize must not be less than 1'],
    ['CB-23', 'pageSize=101', 'pageSize must not be greater than 100'],
    ['CB-25', 'page=1.5', 'page must be an integer number'],
  ])('%s rejects %s', async (_id, query, message) => {
    const res = await list(query).expect(400);
    expect(JSON.stringify(res.body.message)).toContain(message);
  });

  it('CB-16 and CB-20 honour the page size', async () => {
    const res = await list('page=1&pageSize=1').expect(200);
    expect(res.body.items.length).toBeLessThanOrEqual(1);
  });

  it.each([
    ['CB-21', 99],
    ['CB-22', 100],
  ])('%s accepts pageSize=%i', async (_id, size) => {
    const res = await list(`pageSize=${size}`).expect(200);
    expect(res.body.items.length).toBeLessThanOrEqual(size);
  });

  it('CB-18 gives an empty page, with the same total, past the end', async () => {
    const first = await list().expect(200);
    const res = await list('page=100000&pageSize=2').expect(200);
    expect(res.body.items).toEqual([]);
    expect(res.body.total).toBe(first.body.total);
  });

  it('CB-17 pages do not overlap', async () => {
    const p1 = await list('page=1&pageSize=2').expect(200);
    const p2 = await list('page=2&pageSize=2').expect(200);
    const ids1 = p1.body.items.map((i: { id: string }) => i.id);
    for (const item of p2.body.items) expect(ids1).not.toContain(item.id);
  });

  // Fixture-backed cases: builds its own Domain -> Section -> Subsection -> Topic and three
  // multiple-choice items (two published, one under review) under a unique topic name, so the
  // expected rows and totals are exact regardless of what else the dev database holds.
  describe('with a dedicated topic fixture', () => {
    const unique = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const topicName = `CB Fixture Topic ${unique}`;
    let domainId: number;
    const questionIds: string[] = [];

    beforeAll(async () => {
      const domain = await ctx.prisma.domain.create({
        data: { code: `CBF-D-${unique}`, name: 'CB Fixture Domain' },
      });
      domainId = domain.id;
      const section = await ctx.prisma.section.create({
        data: {
          domainId,
          code: `CBF-S-${unique}`,
          name: 'CB Fixture Section',
          description: 'fixture',
        },
      });
      const subsection = await ctx.prisma.subsection.create({
        data: {
          sectionId: section.id,
          code: `CBF-SS-${unique}`,
          name: 'CB Fixture Subsection',
          description: 'fixture',
        },
      });
      const topic = await ctx.prisma.topic.create({
        data: { subsectionId: subsection.id, code: `CBF-T-${unique}`, name: topicName },
      });
      const contentBank = ctx.module.get(ContentBankService);
      for (const [n, status] of [
        [1, 'published'],
        [2, 'published'],
        [3, 'under-review'],
      ] as const) {
        await contentBank.createItem({
          question: `CB fixture item ${n} ${unique}`,
          topic: topic.name,
          topicId: topic.id,
          type: 'multiple-choice',
          status,
          aiExplanationText: 'Fixture explanation.',
          options: ['Right', 'Wrong'],
          correctAnswer: 'Right',
        });
      }
      const rows = await ctx.prisma.question.findMany({
        where: { questionText: { contains: unique } },
        select: { id: true },
      });
      questionIds.push(...rows.map((r) => r.id));
    });

    afterAll(async () => {
      await ctx.prisma.question.deleteMany({ where: { id: { in: questionIds } } });
      await ctx.prisma.topic.deleteMany({ where: { subsection: { section: { domainId } } } });
      await ctx.prisma.subsection.deleteMany({ where: { section: { domainId } } });
      await ctx.prisma.section.deleteMany({ where: { domainId } });
      await ctx.prisma.domain.delete({ where: { id: domainId } });
    });

    const topicQuery = (extra = ''): string => `topic=${encodeURIComponent(topicName)}${extra}`;

    it('CB-13 filters by topic name and returns every item of that topic', async () => {
      const res = await list(topicQuery()).expect(200);
      expect(res.body.total).toBe(3);
      expect(res.body.items).toHaveLength(3);
    });

    it('CB-27 shows each stored question text in the listing', async () => {
      const res = await list(topicQuery()).expect(200);
      const questions: string[] = res.body.items.map((item: { question: string }) => item.question);
      expect(questions.sort()).toEqual(
        [1, 2, 3].map((n) => `CB fixture item ${n} ${unique}`).sort(),
      );
    });

    it('CB-24 returns the single remaining row on the last page', async () => {
      const res = await list(topicQuery('&page=2&pageSize=2')).expect(200);
      expect(res.body.items).toHaveLength(1);
      expect(res.body.total).toBe(3);
    });

    it('CB-26 combines status, type and topic filters', async () => {
      const res = await list(topicQuery('&status=published&type=multiple-choice')).expect(200);
      expect(res.body.total).toBe(2);
      for (const item of res.body.items) {
        expect(item.status).toBe('published');
        expect(item.type).toBe('multiple-choice');
      }
    });
  });
});
