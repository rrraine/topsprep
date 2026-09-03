import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/index.js';
import { AppModule } from './../src/app.module.js';

// Requires a running, Prisma-migrated Postgres reachable via DATABASE_URL
// (docs/CONVENTIONS.md §8 — integration tests hit a real test DB, not a mock).
describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const registeredEmails: string[] = [];

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
    await app.init();

    prisma = moduleFixture.get(PrismaService);
  });

  afterAll(async () => {
    if (registeredEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: registeredEmails } } });
    }
    await app.close();
  });

  const uniqueEmail = (): string =>
    `student.${Date.now()}.${Math.random().toString(36).slice(2)}@example.com`;

  it('registers a new Student account and issues a JWT session', async () => {
    const email = uniqueEmail();
    registeredEmails.push(email);

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Sup3rSecret!' })
      .expect(201);

    expect(res.body.user).toMatchObject({ email, role: 'STUDENT' });
    expect(res.body.user).not.toHaveProperty('password');
    expect(typeof res.body.accessToken).toBe('string');

    const cookies = res.get('Set-Cookie') ?? [];
    expect(cookies.some((c: string) => c.startsWith('refreshToken=') && /HttpOnly/i.test(c))).toBe(
      true,
    );
  });

  it('rejects a duplicate email with 409 Conflict', async () => {
    const email = uniqueEmail();
    registeredEmails.push(email);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Sup3rSecret!' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'AnotherPass1' })
      .expect(409);
  });

  it('rejects a malformed email with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: 'not-an-email', password: 'Sup3rSecret!' })
      .expect(400);
  });

  it('rejects a weak password with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: uniqueEmail(), password: 'weak' })
      .expect(400);
  });

  it('ignores a client-supplied role and always creates a Student account', async () => {
    const email = uniqueEmail();
    registeredEmails.push(email);

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Sup3rSecret!', role: 'ADMIN' })
      .expect(201);

    expect(res.body.user.role).toBe('STUDENT');
  });

  describe('login', () => {
    const password = 'Sup3rSecret!';
    let email: string;

    beforeAll(async () => {
      email = uniqueEmail();
      registeredEmails.push(email);

      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(201);
    });

    it('verifies credentials and issues a JWT session', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);

      expect(res.body.user).toMatchObject({ email, role: 'STUDENT' });
      expect(res.body.user).not.toHaveProperty('password');
      expect(typeof res.body.accessToken).toBe('string');

      const cookies = res.get('Set-Cookie') ?? [];
      expect(
        cookies.some((c: string) => c.startsWith('refreshToken=') && /HttpOnly/i.test(c)),
      ).toBe(true);
    });

    it('rejects an incorrect password with 401 Unauthorized', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'WrongPassword1' })
        .expect(401);
    });

    it('rejects an unknown email with 401 Unauthorized', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: uniqueEmail(), password })
        .expect(401);
    });

    it('rejects a malformed email with 400 Bad Request', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email', password })
        .expect(400);
    });
  });
});
