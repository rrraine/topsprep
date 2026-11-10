import cookieParser from 'cookie-parser';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { vi } from 'vitest';
import { PrismaService } from '../src/prisma/index.js';
import { MailService } from '../src/mail/index.js';
import { AppModule } from './../src/app.module.js';
import { verifyEmail } from './helpers/e2e-app.js';

// Requires a running, Prisma-migrated Postgres reachable via DATABASE_URL and a running Redis
// reachable via REDIS_URL (docs/CONVENTIONS.md §8), same as auth.e2e-spec.ts.
// `docker compose -f infra/docker-compose.yml up -d` brings both up.
//
// Overrides MailService rather than mocking Resend's REST API via nock (the technique
// auth.e2e-spec.ts uses for Google's OAuth endpoints) — Node's global `fetch` runs on undici, not
// the `http`/`https` core modules nock patches, so nock can't intercept MailService's outbound
// call the way it can passport-google-oauth20's. Overriding the provider still exercises the real
// route/guard/AuthService#requestPasswordReset/resetPassword/PasswordResetService (Redis-backed
// token) end to end; only the actual external HTTP call to Resend is swapped out, which is also
// exactly what should never fire for real in a test run.
describe('Password reset (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let sendPasswordResetEmail: ReturnType<typeof vi.fn>;
  const registeredEmails: string[] = [];

  beforeAll(async () => {
    sendPasswordResetEmail = vi.fn().mockResolvedValue(undefined);

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(MailService)
      .useValue({ sendPasswordResetEmail })
      .compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
    app.use(cookieParser());
    await app.init();

    prisma = moduleFixture.get(PrismaService);
  });

  beforeEach(() => {
    sendPasswordResetEmail.mockClear();
  });

  afterAll(async () => {
    if (registeredEmails.length > 0) {
      await prisma.user.deleteMany({ where: { email: { in: registeredEmails } } });
    }
    await app.close();
  });

  const uniqueEmail = (): string =>
    `student.${Date.now()}.${Math.random().toString(36).slice(2)}@example.com`;

  const registerStudent = async (password: string): Promise<string> => {
    const email = uniqueEmail();
    registeredEmails.push(email);
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password, firstName: 'Test', lastName: 'Student' })
      .expect(201);
    // Login needs a verified email; the reset flow itself does not, but the tests sign in after.
    await verifyEmail(prisma, email);
    return email;
  };

  // AuthService#requestPasswordReset deliberately doesn't wait on the token mint / email send
  // (fire-and-forget, to keep response timing identical for known vs. unknown emails — see that
  // method's doc comment), so the POST response can land before MailService is actually called.
  // Poll for the expected call count rather than asserting immediately after the request.
  const waitForResetEmailCall = async (expectedCallCount: number): Promise<string> => {
    await vi.waitFor(() => {
      expect(sendPasswordResetEmail).toHaveBeenCalledTimes(expectedCallCount);
    });
    const call = sendPasswordResetEmail.mock.calls.at(-1) as [string, string, number];
    const token = new URL(call[1]).searchParams.get('token');
    if (!token) throw new Error(`No token query param on reset link: ${call[1]}`);
    return token;
  };

  it('always returns the same generic response, whether or not the email is registered', async () => {
    const email = await registerStudent('Sup3rSecret!');

    const known = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(200);
    await waitForResetEmailCall(1);

    const unknown = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'nobody@example.com' })
      .expect(200);

    expect(known.body).toEqual(unknown.body);
    // No account matched, so no email was ever queued for it — the call count stays at 1.
    expect(sendPasswordResetEmail).toHaveBeenCalledTimes(1);
  });

  it('completes forgot-password -> reset-password -> login with the new password', async () => {
    const email = await registerStudent('OldPassw0rd!');

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(200);
    const token = await waitForResetEmailCall(1);
    expect(sendPasswordResetEmail).toHaveBeenCalledWith(
      email,
      expect.stringContaining('/reset-password?token='),
      expect.any(Number),
    );

    const resetRes = await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'NewPassw0rd!' })
      .expect(200);

    // Flow is reset -> login, not reset -> auto sign-in: no session/tokens come back here.
    expect(resetRes.body).not.toHaveProperty('accessToken');

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'OldPassw0rd!' })
      .expect(401);

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password: 'NewPassw0rd!' })
      .expect(200);
  });

  it('rejects reusing the same reset token a second time', async () => {
    const email = await registerStudent('OldPassw0rd!');

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(200);
    const token = await waitForResetEmailCall(1);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'NewPassw0rd!' })
      .expect(200);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'AnotherPass1!' })
      .expect(400);
  });

  it('rejects an unknown/malformed reset token with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: 'not-a-real-token-at-all-000000', newPassword: 'NewPassw0rd!' })
      .expect(400);
  });

  it('rejects a weak new password with 400 Bad Request', async () => {
    const email = await registerStudent('OldPassw0rd!');

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(200);
    const token = await waitForResetEmailCall(1);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token, newPassword: 'weak' })
      .expect(400);
  });

  it('requesting a second reset link invalidates the first one', async () => {
    const email = await registerStudent('OldPassw0rd!');

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(200);
    const firstToken = await waitForResetEmailCall(1);

    await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .send({ email })
      .expect(200);
    const secondToken = await waitForResetEmailCall(2);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: firstToken, newPassword: 'NewPassw0rd!' })
      .expect(400);

    await request(app.getHttpServer())
      .post('/api/v1/auth/reset-password')
      .send({ token: secondToken, newPassword: 'NewPassw0rd!' })
      .expect(200);
  });
});
