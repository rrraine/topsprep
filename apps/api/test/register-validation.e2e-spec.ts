import request from 'supertest';
import {
  type E2eContext,
  TEST_PASSWORD,
  createE2eApp,
  uniqueEmail,
  verifyEmail,
} from './helpers/e2e-app.js';

// Module A (Account Registration) boundary and equivalence-class cases, run through the real
// HTTP stack against PostgreSQL and Redis. Case ids match docs/Final_Project_Documentation.pdf
// (E.1 Software Test Document). `docker compose -f infra/docker-compose.yml up -d` brings the
// infrastructure up.
describe('Registration validation (e2e)', () => {
  let ctx: E2eContext;
  const created: string[] = [];

  beforeAll(async () => {
    ctx = await createE2eApp();
  });

  afterAll(async () => {
    if (created.length > 0) {
      await ctx.prisma.user.deleteMany({ where: { email: { in: created } } });
    }
    await ctx.app.close();
  });

  const register = (body: Record<string, unknown>) =>
    request(ctx.app.getHttpServer()).post('/api/v1/auth/register').send(body);

  const valid = (
    email: string,
    overrides: Record<string, unknown> = {},
  ): Record<string, unknown> => ({
    email,
    password: TEST_PASSWORD,
    firstName: 'Juan',
    lastName: 'Dela Cruz',
    ...overrides,
  });

  /** Builds a valid-looking email of exactly `length` characters (local part <= 64, labels <= 63). */
  const emailOfLength = (length: number): string => {
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const local = `u${stamp}`.padEnd(Math.min(64, length - 6), 'a');
    let rest = length - local.length - 1; // domain length incl. dots
    const labels: string[] = [];
    while (rest > 63 + 1 + 3) {
      labels.push('b'.repeat(63));
      rest -= 64;
    }
    // Last label(s) must end with an alphabetic TLD of 2+ chars.
    const lastLen = rest;
    labels.push(`${'c'.repeat(lastLen - 4)}.com`);
    const email = `${local}@${labels.join('.')}`;
    if (email.length !== length) throw new Error(`built ${email.length}, wanted ${length}`);
    return email;
  };

  const registerOk = async (body: Record<string, unknown>): Promise<void> => {
    created.push(String(body['email']));
    await register(body).expect(201);
  };

  const rowCount = (email: string): Promise<number> =>
    ctx.prisma.user.count({ where: { email: { equals: email, mode: 'insensitive' } } });

  describe('email', () => {
    it('REG-03 treats a duplicate email with different letter case as a duplicate', async () => {
      const email = uniqueEmail('maria');
      await registerOk(valid(email));
      await register(valid(email.toUpperCase())).expect(409);
      expect(await rowCount(email)).toBe(1);
    });

    it('REG-05 rejects a missing email', async () => {
      const body = valid('x@example.com');
      delete body['email'];
      await register(body).expect(400);
    });

    it.each([
      ['REG-06', 253],
      ['REG-07', 254],
    ])('%s accepts an email of %i characters', async (_id, length) => {
      await registerOk(valid(emailOfLength(length)));
    });

    it('REG-08 rejects an email of 255 characters and stores no row', async () => {
      const email = emailOfLength(255);
      await register(valid(email)).expect(400);
      expect(await rowCount(email)).toBe(0);
    });

    it('REG-09 rejects an email below the shortest valid form (a@b.c)', async () => {
      await register(valid('a@b.c')).expect(400);
    });

    it.each([
      ['REG-10', 'a@b.co'],
      ['REG-11', 'ab@b.co'],
    ])('%s accepts a very short valid email', async (_id, email) => {
      await registerOk(valid(email));
    });
  });

  describe('password', () => {
    it('REG-12 rejects a missing password', async () => {
      const body = valid(uniqueEmail());
      delete body['password'];
      await register(body).expect(400);
    });

    it('REG-13 rejects a 7-character password with the length message', async () => {
      const res = await register(valid(uniqueEmail(), { password: 'Pebble1' })).expect(400);
      expect(JSON.stringify(res.body.message)).toContain(
        'password must be longer than or equal to 8 characters',
      );
    });

    it.each([
      ['REG-14', 'Pebble12'],
      ['REG-15', 'Pebble123'],
      ['REG-16', `Pebble1${'a'.repeat(64)}`],
    ])(
      '%s accepts a password at the lower or just-inside-upper boundary',
      async (_id, password) => {
        await registerOk(valid(uniqueEmail(), { password }));
      },
    );

    it('REG-17 accepts a 72-character password and the same password can sign in', async () => {
      const email = uniqueEmail();
      const password = `Pebble1${'a'.repeat(65)}`;
      expect(password).toHaveLength(72);
      await registerOk(valid(email, { password }));
      await verifyEmail(ctx.prisma, email);
      await request(ctx.app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);
    });

    it('REG-18 rejects a 73-character password with the length message', async () => {
      const res = await register(
        valid(uniqueEmail(), { password: `Pebble1${'a'.repeat(66)}` }),
      ).expect(400);
      expect(JSON.stringify(res.body.message)).toContain('shorter than or equal to 72 characters');
    });

    it.each([
      ['REG-19', 'pebblereview2026'],
      ['REG-20', 'PEBBLEREVIEW2026'],
      ['REG-21', 'PebbleReviewNow'],
    ])('%s rejects a password missing a required character class', async (_id, password) => {
      const res = await register(valid(uniqueEmail(), { password })).expect(400);
      expect(JSON.stringify(res.body.message)).toContain(
        'password must contain an uppercase letter, a lowercase letter, and a number',
      );
    });
  });

  describe('names', () => {
    it('REG-23 accepts a 100-character first name and stores it', async () => {
      const email = uniqueEmail();
      await registerOk(valid(email, { firstName: 'J'.repeat(100) }));
      const row = await ctx.prisma.user.findUniqueOrThrow({ where: { email } });
      expect(row.firstName).toHaveLength(100);
    });

    it('REG-24 rejects a 101-character first name and stores no row', async () => {
      const email = uniqueEmail();
      await register(valid(email, { firstName: 'J'.repeat(101) })).expect(400);
      expect(await rowCount(email)).toBe(0);
    });
  });
});
