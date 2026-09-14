import cookieParser from 'cookie-parser';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { PrismaService } from '../src/prisma/index.js';
import { AppModule } from './../src/app.module.js';

// Requires a running, Prisma-migrated Postgres reachable via DATABASE_URL and a running Redis
// reachable via REDIS_URL (docs/CONVENTIONS.md §8 — integration tests hit real infra, not a
// mock; the logout tests below exercise the Redis-backed JWT revocation list).
// `docker compose -f infra/docker-compose.yml up -d` brings both up.
describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  const registeredEmails: string[] = [];

  beforeAll(async () => {
    // Rate limiting is disabled under NODE_ENV=test (see ThrottlerModule config in
    // app.module.ts), so this suite's many /auth/* calls from one IP don't trip the per-IP caps.
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
    app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
    // Mirrors main.ts's real bootstrap — needed so /auth/refresh can read the refresh-token
    // cookie the way it does in production; the test app is built independently of bootstrap().
    app.use(cookieParser());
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

  describe('refresh', () => {
    const password = 'Sup3rSecret!';

    const registerFreshUser = async (): Promise<{ email: string; refreshCookie: string }> => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(201);

      const cookies = res.get('Set-Cookie') ?? [];
      const cookie = cookies.find((c: string) => c.startsWith('refreshToken='));
      if (!cookie) throw new Error('register did not set a refresh-token cookie');
      return { email, refreshCookie: cookie.split(';')[0]! };
    };

    it('rejects a request with no refresh-token cookie', async () => {
      await request(app.getHttpServer()).post('/api/v1/auth/refresh').expect(401);
    });

    it('rejects a malformed cookie value', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'refreshToken=not-a-real-jwt')
        .expect(401);
    });

    it('rotates the refresh token and issues a working new access token', async () => {
      const { email, refreshCookie } = await registerFreshUser();

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .expect(200);

      expect(res.body.user).toMatchObject({ email, role: 'STUDENT' });
      expect(typeof res.body.accessToken).toBe('string');

      const cookies = res.get('Set-Cookie') ?? [];
      const newCookie = cookies.find((c: string) => c.startsWith('refreshToken='));
      expect(newCookie).toBeDefined();
      expect(newCookie).not.toEqual(refreshCookie);

      // The new access token actually works against a real guarded route, not just well-formed.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${res.body.accessToken}`)
        .expect(204);
    });

    it('rejects the same refresh token a second time — rotation makes it single-use', async () => {
      const { refreshCookie } = await registerFreshUser();

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', refreshCookie)
        .expect(401);
    });
  });

  describe('profile', () => {
    const password = 'Sup3rSecret!';

    const registerFreshUser = async (): Promise<{ email: string; accessToken: string }> => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password, firstName: 'Juan', lastName: 'Dela Cruz' })
        .expect(201);
      return { email, accessToken: res.body.accessToken as string };
    };

    it('rejects an unauthenticated request with 401', async () => {
      await request(app.getHttpServer())
        .patch('/api/v1/auth/profile')
        .send({ firstName: 'Juanito' })
        .expect(401);
    });

    it('updates only the fields sent, leaving the rest untouched', async () => {
      const { accessToken } = await registerFreshUser();

      const res = await request(app.getHttpServer())
        .patch('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ firstName: 'Juanito' })
        .expect(200);

      expect(res.body).toMatchObject({ firstName: 'Juanito', lastName: 'Dela Cruz' });
    });

    it('rejects a duplicate email with 409 Conflict', async () => {
      const { email: takenEmail } = await registerFreshUser();
      const { accessToken } = await registerFreshUser();

      await request(app.getHttpServer())
        .patch('/api/v1/auth/profile')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ email: takenEmail })
        .expect(409);
    });
  });

  describe('change-password', () => {
    const password = 'Sup3rSecret!';

    const registerFreshUser = async (): Promise<{ email: string; accessToken: string }> => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(201);
      return { email, accessToken: res.body.accessToken as string };
    };

    it('rejects an unauthenticated request with 401', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/change-password')
        .send({ currentPassword: password, newPassword: 'NewSup3rSecret!' })
        .expect(401);
    });

    it('rejects an incorrect current password without rotating any session', async () => {
      const { accessToken } = await registerFreshUser();

      await request(app.getHttpServer())
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ currentPassword: 'WrongPassword1!', newPassword: 'NewSup3rSecret!' })
        .expect(401);

      // The original token still works — a rejected attempt must not touch existing sessions.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);
    });

    it('changes the password, issues a working new session, and revokes the old one', async () => {
      const { email, accessToken } = await registerFreshUser();

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ currentPassword: password, newPassword: 'NewSup3rSecret!' })
        .expect(200);

      expect(typeof res.body.accessToken).toBe('string');
      expect(res.body.accessToken).not.toBe(accessToken);

      // The old access token was revoked by the password change — the account-wide cutoff hits
      // every token issued before it, this one included.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);

      // The new password actually works for a fresh login.
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'NewSup3rSecret!' })
        .expect(200);
    });
  });

  describe('logout / JWT revocation', () => {
    const password = 'Sup3rSecret!';

    const registerFreshUser = async (): Promise<string> => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password })
        .expect(201);
      return res.body.accessToken as string;
    };

    it('rejects an unauthenticated logout with 401', async () => {
      await request(app.getHttpServer()).post('/api/v1/auth/logout').expect(401);
    });

    it('revokes the current access token so it stops working immediately', async () => {
      const accessToken = await registerFreshUser();

      // The token works right now.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);

      // Same token, still within its 1h expiry, is now rejected — it's on the revocation list.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(401);
    });

    it('clears the refresh-token cookie on logout', async () => {
      const accessToken = await registerFreshUser();

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${accessToken}`)
        .expect(204);

      const cookies = res.get('Set-Cookie') ?? [];
      expect(
        cookies.some(
          (c: string) => c.startsWith('refreshToken=') && /Expires=Thu, 01 Jan 1970/i.test(c),
        ),
      ).toBe(true);
    });

    it('?scope=all ends every session the user holds', async () => {
      const first = await registerFreshUser();

      // A second session for the same account.
      const email = registeredEmails[registeredEmails.length - 1];
      const second = (
        await request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .send({ email, password })
          .expect(200)
      ).body.accessToken as string;

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout?scope=all')
        .set('Authorization', `Bearer ${first}`)
        .expect(204);

      // Neither the caller's token nor the other session's token works afterward.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${first}`)
        .expect(401);
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${second}`)
        .expect(401);
    });

    it('lets the user obtain a working session again after a scope=all logout', async () => {
      const token = await registerFreshUser();
      const email = registeredEmails[registeredEmails.length - 1];

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout?scope=all')
        .set('Authorization', `Bearer ${token}`)
        .expect(204);

      // `iat` is whole seconds and the cutoff is "now"; wait past the second boundary so the
      // replacement token is unambiguously issued *after* the cutoff.
      await new Promise((resolve) => setTimeout(resolve, 1_100));

      const fresh = (
        await request(app.getHttpServer())
          .post('/api/v1/auth/login')
          .send({ email, password })
          .expect(200)
      ).body.accessToken as string;

      // The new token was issued after the cutoff, so it is accepted.
      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${fresh}`)
        .expect(204);
    });
  });
});
