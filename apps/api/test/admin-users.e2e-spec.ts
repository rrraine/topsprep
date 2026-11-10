import { randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  type E2eContext,
  type FixtureUser,
  bearer,
  createE2eApp,
  createVerifiedUser,
} from './helpers/e2e-app.js';

// Module E (Admin Student Account Management): GET /admin/users and
// POST /admin/users/:id/revoke-sessions through the real HTTP stack, PostgreSQL and Redis.
// Case ids match docs/Final_Project_Documentation.pdf (E.1). Every fixture email carries a
// unique tag, and listings filter on it, so other rows in the dev database never interfere.
describe('Admin user management (e2e)', () => {
  let ctx: E2eContext;
  let admin: FixtureUser;
  let pedro: FixtureUser;
  let maria: FixtureUser;
  let juan: FixtureUser;
  const tag = `zz${Date.now().toString(36)}`;
  const userIds: string[] = [];

  const list = (query: string) =>
    request(ctx.app.getHttpServer())
      .get(`/api/v1/admin/users?${query}`)
      .set('Authorization', bearer(admin));

  const revoke = (id: string, as: FixtureUser = admin) =>
    request(ctx.app.getHttpServer())
      .post(`/api/v1/admin/users/${id}/revoke-sessions`)
      .set('Authorization', bearer(as));

  // /student/status is a public ping, so a guarded route proves whether a token still works.
  // A 401 here means the token was revoked; a working token logs out (204).
  const guardedCall = (user: FixtureUser) =>
    request(ctx.app.getHttpServer())
      .patch('/api/v1/auth/profile')
      .set('Authorization', bearer(user))
      .send({});

  beforeAll(async () => {
    ctx = await createE2eApp();
    admin = await createVerifiedUser(ctx, 'ADMIN', `${tag}.admin@example.com`);
    pedro = await createVerifiedUser(ctx, 'STUDENT', `${tag}.pedro@example.com`);
    await new Promise((r) => setTimeout(r, 15));
    maria = await createVerifiedUser(ctx, 'STUDENT', `${tag}.maria@example.com`);
    await new Promise((r) => setTimeout(r, 15));
    juan = await createVerifiedUser(ctx, 'STUDENT', `${tag}.juan@example.com`);
    userIds.push(admin.id, pedro.id, maria.id, juan.id);
  });

  afterAll(async () => {
    await ctx.prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await ctx.app.close();
  });

  describe('GET /admin/users', () => {
    it('rejects an unauthenticated caller with 401 and a student with 403', async () => {
      await request(ctx.app.getHttpServer()).get('/api/v1/admin/users').expect(401);
      await request(ctx.app.getHttpServer())
        .get('/api/v1/admin/users')
        .set('Authorization', bearer(maria))
        .expect(403);
    });

    it('USR-01 lists students only, newest first, never the admin', async () => {
      const res = await list(`search=${tag}`).expect(200);
      const emails = res.body.users.map((u: { email: string }) => u.email);
      // Newest first = reverse creation order.
      expect(emails).toEqual([juan, maria, pedro].map((u) => u.email));
      expect(res.body.total).toBe(3);
      expect(emails).not.toContain(admin.email);
    });

    it('USR-02 searches by part of an email', async () => {
      const res = await list(`search=${tag}.maria`).expect(200);
      expect(res.body.users.map((u: { email: string }) => u.email)).toEqual([maria.email]);
      expect(res.body.total).toBe(1);
    });

    // DEF-07 (fixed): the search must ignore letter case even for an upper-case term.
    it('USR-03 ignores letter case in the search', async () => {
      const res = await list(`search=${tag.toUpperCase()}.MARIA`).expect(200);
      expect(res.body.total).toBe(1);
      expect(res.body.users[0].email).toBe(maria.email);
    });

    it('USR-04 keeps an admin hidden even when the search matches the admin email', async () => {
      const res = await list(`search=${tag}.admin`).expect(200);
      expect(res.body.users).toEqual([]);
      expect(res.body.total).toBe(0);
    });

    it('USR-05 returns an empty list for a search with no match', async () => {
      const res = await list(`search=${tag}-no-such-student`).expect(200);
      expect(res.body.users).toEqual([]);
      expect(res.body.total).toBe(0);
    });

    it('USR-06 treats an empty search as no filter', async () => {
      const res = await list('search=').expect(200);
      expect(res.body.total).toBeGreaterThanOrEqual(3);
    });

    it.each([
      ['USR-07', 'page=0', 'page must not be less than 1'],
      ['USR-11', 'pageSize=0', 'pageSize must not be less than 1'],
      ['USR-14', 'pageSize=101', 'pageSize must not be greater than 100'],
    ])('%s rejects %s', async (_id, query, message) => {
      const res = await list(query).expect(400);
      expect(JSON.stringify(res.body.message)).toContain(message);
    });

    it('USR-08 returns the first page of two', async () => {
      const res = await list(`search=${tag}&page=1&pageSize=2`).expect(200);
      expect(res.body.users).toHaveLength(2);
      expect(res.body.total).toBe(3);
    });

    it('USR-09 returns the last page with the remaining student', async () => {
      const res = await list(`search=${tag}&page=2&pageSize=2`).expect(200);
      expect(res.body.users).toHaveLength(1);
      expect(res.body.total).toBe(3);
    });

    it('USR-10 returns an empty page past the end but keeps the total', async () => {
      const res = await list(`search=${tag}&page=3&pageSize=2`).expect(200);
      expect(res.body.users).toEqual([]);
      expect(res.body.total).toBe(3);
    });

    it('USR-12 returns one row at the minimum page size', async () => {
      const res = await list(`search=${tag}&pageSize=1`).expect(200);
      expect(res.body.users).toHaveLength(1);
      expect(res.body.total).toBe(3);
    });

    it.each([
      ['USR-13', 100],
      ['USR-15', 99],
    ])('%s returns all three students at pageSize=%i', async (_id, size) => {
      const res = await list(`search=${tag}&pageSize=${size}`).expect(200);
      expect(res.body.users).toHaveLength(3);
      expect(res.body.total).toBe(3);
    });

    it('USR-16 shows placeholder fields instead of invented values', async () => {
      const res = await list(`search=${tag}.maria`).expect(200);
      expect(res.body.users[0]).toMatchObject({
        name: maria.email,
        email: maria.email,
        program: '',
        year: '',
        level: null,
        isRecentlyActive: false,
        lastActiveLabel: 'Not tracked yet',
      });
    });
  });

  describe('POST /admin/users/:id/revoke-sessions', () => {
    it('rejects a student caller with 403', async () => {
      await revoke(juan.id, maria).expect(403);
    });

    it("USR-17 revokes a student's sessions so the old token stops working", async () => {
      const victim = await createVerifiedUser(ctx, 'STUDENT');
      userIds.push(victim.id);
      await guardedCall(victim).expect(200);

      await revoke(victim.id).expect(204);

      await guardedCall(victim).expect(401);
    });

    it('USR-18 rejects an id that is not a UUID', async () => {
      const res = await revoke('123').expect(400);
      expect(JSON.stringify(res.body.message)).toContain('Validation failed (uuid is expected)');
    });

    it('USR-19 answers 404 for an unknown user id (DEF-04 fix)', async () => {
      await revoke(randomUUID()).expect(404);
    });

    it("USR-20 answers 403 for an admin's id and leaves that admin's token working (DEF-04 fix)", async () => {
      const otherAdmin = await createVerifiedUser(ctx, 'ADMIN');
      userIds.push(otherAdmin.id);
      await revoke(otherAdmin.id).expect(403);
      await guardedCall(otherAdmin).expect(200);
    });
  });
});
