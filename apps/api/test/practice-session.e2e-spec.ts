import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { ProgressSyncService } from '../src/progress-sync/index.js';
import {
  type E2eContext,
  type FixtureUser,
  bearer,
  createE2eApp,
  createVerifiedUser,
} from './helpers/e2e-app.js';

// Module C (Practice Session): start, complete and the stale-session sweep through the real HTTP
// stack and PostgreSQL. Case ids match docs/Final_Project_Documentation.pdf (E.1).
describe('Practice sessions (e2e)', () => {
  let ctx: E2eContext;
  let juan: FixtureUser;
  let maria: FixtureUser;
  const userIds: string[] = [];

  const start = (user: FixtureUser, body: Record<string, unknown>) =>
    request(ctx.app.getHttpServer())
      .post('/api/v1/student/practice/sessions')
      .set('Authorization', bearer(user))
      .send(body);

  const complete = (user: FixtureUser, id: string) =>
    request(ctx.app.getHttpServer())
      .post(`/api/v1/student/practice/sessions/${id}/complete`)
      .set('Authorization', bearer(user))
      .send({});

  const sessionCount = (userId: string): Promise<number> =>
    ctx.prisma.practiceSession.count({ where: { userId } });

  beforeAll(async () => {
    ctx = await createE2eApp();
    juan = await createVerifiedUser(ctx, 'STUDENT');
    maria = await createVerifiedUser(ctx, 'STUDENT');
    userIds.push(juan.id, maria.id);
  });

  afterAll(async () => {
    await ctx.prisma.practiceSession.deleteMany({ where: { userId: { in: userIds } } });
    await ctx.prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await ctx.app.close();
  });

  describe('start', () => {
    it('rejects an unauthenticated request with 401', async () => {
      await request(ctx.app.getHttpServer())
        .post('/api/v1/student/practice/sessions')
        .send({ mode: 'ZEN' })
        .expect(401);
    });

    it('STK-02 starts a Zen session with no config', async () => {
      const res = await start(juan, { mode: 'ZEN' }).expect(201);
      const row = await ctx.prisma.practiceSession.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(row).toMatchObject({
        mode: 'ZEN',
        status: 'IN_PROGRESS',
        completedAt: null,
        userId: juan.id,
      });
      expect(row.config).toBeNull();
    });

    it('STK-03 rejects a config on a non-TARGETED session and creates no row', async () => {
      const before = await sessionCount(juan.id);
      const res = await start(juan, {
        mode: 'ZEN',
        config: {
          domain: 'M1',
          subtopicIds: [randomUUID()],
          types: [],
          count: 5,
          timeLimitMin: 0,
          check: 'end',
        },
      }).expect(400);
      expect(JSON.stringify(res.body.message)).toContain(
        'config is only valid for TARGETED sessions',
      );
      expect(await sessionCount(juan.id)).toBe(before);
    });

    it('STK-04 rejects an unknown mode', async () => {
      const before = await sessionCount(juan.id);
      await start(juan, { mode: 'PRACTICE' }).expect(400);
      expect(await sessionCount(juan.id)).toBe(before);
    });

    it('STK-05 rejects a missing mode', async () => {
      const before = await sessionCount(juan.id);
      await start(juan, {}).expect(400);
      expect(await sessionCount(juan.id)).toBe(before);
    });

    it('STK-06 rejects a TARGETED config whose subtopic id is not a UUID', async () => {
      await start(juan, {
        mode: 'TARGETED',
        config: {
          domain: 'M1',
          subtopicIds: ['abc'],
          types: [],
          count: 5,
          timeLimitMin: 0,
          check: 'end',
        },
      }).expect(400);
    });

    it('rejects a TARGETED session with no config', async () => {
      const res = await start(juan, { mode: 'TARGETED' }).expect(400);
      expect(JSON.stringify(res.body.message)).toContain('TARGETED sessions need a config');
    });

    it('STK-01 starts a Library (TARGETED) session with a valid config and stores it', async () => {
      const config = {
        domain: 'M1',
        subtopicIds: [randomUUID()],
        types: [],
        count: 5,
        timeLimitMin: 0,
        check: 'end',
      };
      const res = await start(juan, { mode: 'TARGETED', config }).expect(201);
      const row = await ctx.prisma.practiceSession.findUniqueOrThrow({
        where: { id: res.body.id },
      });
      expect(row.mode).toBe('TARGETED');
      expect(row.config).toMatchObject({ domain: 'M1', count: 5 });
    });

    it('refuses to start a Mock Exam through the practice route', async () => {
      await start(juan, { mode: 'MOCK_EXAM' }).expect(400);
    });
  });

  describe('complete', () => {
    it("STK-10 completes the caller's own session", async () => {
      const { body } = await start(juan, { mode: 'ZEN' }).expect(201);
      await complete(juan, body.id).expect(204);
      const row = await ctx.prisma.practiceSession.findUniqueOrThrow({ where: { id: body.id } });
      expect(row.status).toBe('SUBMITTED');
      expect(row.completedAt).not.toBeNull();
    });

    it('STK-11 rejects completing the same session twice and keeps completedAt', async () => {
      const { body } = await start(juan, { mode: 'ZEN' }).expect(201);
      await complete(juan, body.id).expect(204);
      const first = await ctx.prisma.practiceSession.findUniqueOrThrow({ where: { id: body.id } });
      const res = await complete(juan, body.id).expect(404);
      expect(JSON.stringify(res.body.message)).toContain('Practice session not found');
      const second = await ctx.prisma.practiceSession.findUniqueOrThrow({ where: { id: body.id } });
      expect(second.completedAt).toEqual(first.completedAt);
    });

    it("STK-12 rejects completing another student's session", async () => {
      const { body } = await start(maria, { mode: 'ZEN' }).expect(201);
      await complete(juan, body.id).expect(404);
      const row = await ctx.prisma.practiceSession.findUniqueOrThrow({ where: { id: body.id } });
      expect(row.status).toBe('IN_PROGRESS');
    });

    it('STK-13 rejects a session id that is not a UUID', async () => {
      await complete(juan, '123').expect(400);
    });
  });

  describe('stale-session sweep (scheduled task)', () => {
    const hoursAgo = (h: number, extraMin = 0): Date =>
      new Date(Date.now() - (h * 60 + extraMin) * 60_000);

    const sweepWith = async (startedAt: Date): Promise<string> => {
      const row = await ctx.prisma.practiceSession.create({
        data: { userId: juan.id, mode: 'ZEN', startedAt },
      });
      await ctx.module.get(ProgressSyncService).sweepAbandonedSessions();
      return (await ctx.prisma.practiceSession.findUniqueOrThrow({ where: { id: row.id } })).status;
    };

    it('STK-07 abandons a session idle for 6 h 1 min', async () => {
      expect(await sweepWith(hoursAgo(6, 1))).toBe('ABANDONED');
    });

    it('STK-08 keeps a session idle for just under the 6 h limit', async () => {
      // Exactly 6 h can tip over while the test runs; 5 h 59 min 55 s is the stable edge.
      expect(await sweepWith(new Date(Date.now() - (6 * 3600 - 5) * 1000))).toBe('IN_PROGRESS');
    });

    it('STK-09 keeps a session idle for 5 h 59 min', async () => {
      expect(await sweepWith(hoursAgo(5, 59))).toBe('IN_PROGRESS');
    });
  });
});
