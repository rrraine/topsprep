import cookieParser from 'cookie-parser';
import nock from 'nock';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppConfigService } from '../src/config/app-config.service.js';
import { PrismaService } from '../src/prisma/index.js';
import { AppModule } from './../src/app.module.js';
import { verifyEmail } from './helpers/e2e-app.js';

// Requires a running, Prisma-migrated Postgres reachable via DATABASE_URL and a running Redis
// reachable via REDIS_URL (docs/CONVENTIONS.md §8 — integration tests hit real infra, not a
// mock; the logout tests below exercise the Redis-backed JWT revocation list).
// `docker compose -f infra/docker-compose.yml up -d` brings both up.
describe('AuthController (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;
  let appConfig: AppConfigService;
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
    appConfig = moduleFixture.get(AppConfigService);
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
      .send({ email, password: 'Sup3rSecret!', firstName: 'Test', lastName: 'Student' })
      .expect(201);

    expect(res.body.user).toMatchObject({ email, role: 'STUDENT' });
    expect(res.body.user).not.toHaveProperty('password');
    expect(typeof res.body.accessToken).toBe('string');

    // A password account must verify its email before first sign-in, so registration sets no
    // refresh cookie and the account starts unverified with a bcrypt hash (never plain text).
    const cookies = res.get('Set-Cookie') ?? [];
    expect(cookies.some((c: string) => c.startsWith('refreshToken='))).toBe(false);
    const row = await prisma.user.findUniqueOrThrow({ where: { email } });
    expect(row.role).toBe('STUDENT');
    expect(row.emailVerifiedAt).toBeNull();
    expect(row.passwordHash).toMatch(/^\$2[aby]\$/);
  });

  it('rejects a duplicate email with 409 Conflict', async () => {
    const email = uniqueEmail();
    registeredEmails.push(email);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'Sup3rSecret!', firstName: 'Test', lastName: 'Student' })
      .expect(201);

    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email, password: 'AnotherPass1', firstName: 'Test', lastName: 'Student' })
      .expect(409);
  });

  it('rejects a malformed email with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email: 'not-an-email',
        password: 'Sup3rSecret!',
        firstName: 'Test',
        lastName: 'Student',
      })
      .expect(400);
  });

  it('rejects a weak password with 400 Bad Request', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({ email: uniqueEmail(), password: 'weak', firstName: 'Test', lastName: 'Student' })
      .expect(400);
  });

  it('ignores a client-supplied role and always creates a Student account', async () => {
    const email = uniqueEmail();
    registeredEmails.push(email);

    const res = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        email,
        password: 'Sup3rSecret!',
        role: 'ADMIN',
        firstName: 'Test',
        lastName: 'Student',
      })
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
        .send({ email, password, firstName: 'Test', lastName: 'Student' })
        .expect(201);
    });

    it('rejects an unverified account with 403 Forbidden', async () => {
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(403);
    });

    it('verifies credentials and issues a JWT session', async () => {
      await verifyEmail(prisma, email);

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
        .send({ email, password, firstName: 'Test', lastName: 'Student' })
        .expect(201);
      void res;
      // Registration sets no cookie (email must be verified first), so verify, then sign in.
      await verifyEmail(prisma, email);
      const login = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);

      const cookies = login.get('Set-Cookie') ?? [];
      const cookie = cookies.find((c: string) => c.startsWith('refreshToken='));
      if (!cookie) throw new Error('login did not set a refresh-token cookie');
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

    it('lets only one of two concurrent refreshes with the same token succeed', async () => {
      const { refreshCookie } = await registerFreshUser();

      const responses = await Promise.all(
        [0, 1].map(() =>
          request(app.getHttpServer()).post('/api/v1/auth/refresh').set('Cookie', refreshCookie),
        ),
      );

      expect(responses.map((r) => r.status).sort()).toEqual([200, 401]);
    });

    it('logout also ends the paired refresh token, not just the access token', async () => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      const registerRes = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password, firstName: 'Test', lastName: 'Student' })
        .expect(201);
      void registerRes;
      await verifyEmail(prisma, email);
      const loginRes = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password })
        .expect(200);
      const refreshCookie = (loginRes.get('Set-Cookie') ?? [])
        .find((c: string) => c.startsWith('refreshToken='))!
        .split(';')[0]!;

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
        .expect(204);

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
        .send({ email, password, firstName: 'Test', lastName: 'Student' })
        .expect(201);
      await verifyEmail(prisma, email);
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
        // 400, not 401 — the request is authenticated; only the form input is wrong. 401 is
        // reserved for an expired/invalid session (clients sign the user out on it).
        .expect(400);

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

    // Regression: the new session used to land in the same second as the revocation cutoff and
    // be revoked by it, so the user was signed out on their next request.
    it('returns a session that keeps working — both its access and refresh token', async () => {
      const { accessToken } = await registerFreshUser();

      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/change-password')
        .set('Authorization', `Bearer ${accessToken}`)
        .send({ currentPassword: password, newPassword: 'NewSup3rSecret!' })
        .expect(200);
      const newRefreshCookie = (res.get('Set-Cookie') ?? [])
        .find((c: string) => c.startsWith('refreshToken='))!
        .split(';')[0]!;

      await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Cookie', newRefreshCookie)
        .expect(200);

      await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Authorization', `Bearer ${res.body.accessToken}`)
        .expect(204);
    });
  });

  describe('logout / JWT revocation', () => {
    const password = 'Sup3rSecret!';

    const registerFreshUser = async (): Promise<string> => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password, firstName: 'Test', lastName: 'Student' })
        .expect(201);
      await verifyEmail(prisma, email);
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

  // Mocks Google's token/userinfo endpoints (the real network calls GoogleStrategy/passport-
  // oauth2 make internally) via nock, rather than the strategy itself — this exercises the real
  // route wiring end to end (guard, CSRF state, cookie-setting, redirect/response shape,
  // AuthService#loginOrRegisterWithGoogle) instead of just asserting on mocked collaborators.
  // docs/TO-RESOLVE.md #5.
  describe('Google OAuth', () => {
    const GOOGLE_TOKEN_HOST = 'https://www.googleapis.com';
    const GOOGLE_TOKEN_PATH = '/oauth2/v4/token';
    const GOOGLE_USERINFO_PATH = '/oauth2/v3/userinfo';

    beforeAll(() => {
      // supertest's requests to the in-process Nest app also go through the http module nock
      // patches, so localhost must stay allowed — this only blocks real calls reaching Google's
      // endpoints; anything not explicitly mocked below throws instead of hitting the network.
      nock.disableNetConnect();
      nock.enableNetConnect('127.0.0.1');
    });

    afterEach(() => {
      nock.cleanAll();
    });

    afterAll(() => {
      nock.enableNetConnect();
    });

    // GET /auth/google never makes a network call itself — it just builds the authorization
    // redirect URL — so this exercises the real route/guard without any nock mocking.
    const startGoogleAuth = async (): Promise<{ state: string; location: URL }> => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/google')
        .redirects(0)
        .expect(302);
      const location = new URL(res.headers.location as string);
      const state = location.searchParams.get('state');
      if (!state) throw new Error('GET /auth/google did not mint a state param');
      return { state, location };
    };

    const mockGoogleHandshake = (profile: {
      sub: string;
      email?: string;
      email_verified?: boolean;
    }): void => {
      nock(GOOGLE_TOKEN_HOST)
        .post(GOOGLE_TOKEN_PATH)
        .reply(200, { access_token: 'mock-access-token', token_type: 'Bearer', expires_in: 3600 });
      nock(GOOGLE_TOKEN_HOST).get(GOOGLE_USERINFO_PATH).query(true).reply(200, profile);
    };

    const uniqueGoogleProfile = (): { sub: string; email: string } => ({
      sub: `google-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      email: uniqueEmail(),
    });

    it('redirects to Google with a client id, callback, and a minted CSRF state', async () => {
      const { location } = await startGoogleAuth();

      expect(location.hostname).toBe('accounts.google.com');
      expect(location.searchParams.get('client_id')).toBeTruthy();
      expect(location.searchParams.get('scope')).toContain('email');
      expect(location.searchParams.get('state')).toBeTruthy();
    });

    it('registers a new Student on first sign-in and hands off via the exchange code', async () => {
      const { state } = await startGoogleAuth();
      const profile = uniqueGoogleProfile();
      registeredEmails.push(profile.email);
      mockGoogleHandshake({ sub: profile.sub, email: profile.email, email_verified: true });

      const callbackRes = await request(app.getHttpServer())
        .get(`/api/v1/auth/google/callback?code=mock-auth-code&state=${state}`)
        .redirects(0)
        .expect(302);

      const redirectUrl = new URL(callbackRes.headers.location as string);
      expect(redirectUrl.origin + redirectUrl.pathname).toBe(
        `${appConfig.frontendUrl}/auth/callback`,
      );
      const code = redirectUrl.searchParams.get('code');
      expect(code).toBeTruthy();

      const cookies = callbackRes.get('Set-Cookie') ?? [];
      expect(
        cookies.some((c: string) => c.startsWith('refreshToken=') && /HttpOnly/i.test(c)),
      ).toBe(true);

      const exchangeRes = await request(app.getHttpServer())
        .post('/api/v1/auth/google/exchange')
        .send({ code })
        .expect(200);

      expect(exchangeRes.body.user).toMatchObject({ email: profile.email, role: 'STUDENT' });
      expect(typeof exchangeRes.body.accessToken).toBe('string');

      // The exchange code is single-use.
      await request(app.getHttpServer())
        .post('/api/v1/auth/google/exchange')
        .send({ code })
        .expect(401);
    });

    it('logs an existing Google-linked account back in without creating a duplicate', async () => {
      const profile = uniqueGoogleProfile();
      registeredEmails.push(profile.email);

      const firstLogin = await startGoogleAuth();
      mockGoogleHandshake({ sub: profile.sub, email: profile.email, email_verified: true });
      const firstCallback = await request(app.getHttpServer())
        .get(`/api/v1/auth/google/callback?code=mock-auth-code&state=${firstLogin.state}`)
        .redirects(0)
        .expect(302);
      const firstCode = new URL(firstCallback.headers.location as string).searchParams.get('code');
      const firstUserId = (
        await request(app.getHttpServer())
          .post('/api/v1/auth/google/exchange')
          .send({ code: firstCode })
          .expect(200)
      ).body.user.id as string;

      const secondLogin = await startGoogleAuth();
      mockGoogleHandshake({ sub: profile.sub, email: profile.email, email_verified: true });
      const secondCallback = await request(app.getHttpServer())
        .get(`/api/v1/auth/google/callback?code=mock-auth-code&state=${secondLogin.state}`)
        .redirects(0)
        .expect(302);
      const secondCode = new URL(secondCallback.headers.location as string).searchParams.get(
        'code',
      );
      const secondUser = (
        await request(app.getHttpServer())
          .post('/api/v1/auth/google/exchange')
          .send({ code: secondCode })
          .expect(200)
      ).body.user;

      expect(secondUser.id).toBe(firstUserId);
      expect(secondUser.email).toBe(profile.email);
    });

    it('redirects with ?googleError=account_conflict when the email is already a password account', async () => {
      const email = uniqueEmail();
      registeredEmails.push(email);
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({ email, password: 'Sup3rSecret!', firstName: 'Test', lastName: 'Student' })
        .expect(201);

      const { state } = await startGoogleAuth();
      mockGoogleHandshake({ sub: `google-${Date.now()}`, email, email_verified: true });

      const res = await request(app.getHttpServer())
        .get(`/api/v1/auth/google/callback?code=mock-auth-code&state=${state}`)
        .redirects(0)
        .expect(302);

      expect(res.headers.location).toBe(`${appConfig.frontendUrl}/?googleError=account_conflict`);
    });

    it('redirects with ?googleError=email_not_verified when Google reports an unverified email', async () => {
      const { state } = await startGoogleAuth();
      const profile = uniqueGoogleProfile();
      mockGoogleHandshake({ sub: profile.sub, email: profile.email, email_verified: false });

      const res = await request(app.getHttpServer())
        .get(`/api/v1/auth/google/callback?code=mock-auth-code&state=${state}`)
        .redirects(0)
        .expect(302);

      expect(res.headers.location).toBe(`${appConfig.frontendUrl}/?googleError=email_not_verified`);
    });

    it('redirects with ?googleError=missing_email when the Google profile has no email', async () => {
      const { state } = await startGoogleAuth();
      mockGoogleHandshake({ sub: `google-${Date.now()}` });

      const res = await request(app.getHttpServer())
        .get(`/api/v1/auth/google/callback?code=mock-auth-code&state=${state}`)
        .redirects(0)
        .expect(302);

      expect(res.headers.location).toBe(`${appConfig.frontendUrl}/?googleError=missing_email`);
    });

    it('redirects with ?googleError=access_denied when the user cancels consent', async () => {
      // Google itself redirects back with ?error=access_denied (no code/state) when the user
      // declines on the consent screen — no handshake mocking needed for this path.
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/google/callback?error=access_denied')
        .redirects(0)
        .expect(302);

      expect(res.headers.location).toBe(`${appConfig.frontendUrl}/?googleError=access_denied`);
    });

    it('redirects with ?googleError=invalid_state on a missing, forged, or expired state', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/google/callback?code=mock-auth-code&state=forged.state.value')
        .redirects(0)
        .expect(302);

      expect(res.headers.location).toBe(`${appConfig.frontendUrl}/?googleError=invalid_state`);
    });
  });
});
