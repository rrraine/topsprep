import bcrypt from 'bcrypt';
import cookieParser from 'cookie-parser';
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { PrismaService } from '../../src/prisma/index.js';
import { AppModule } from '../../src/app.module.js';

/** Plain password every fixture account uses; satisfies the complexity rule. */
export const TEST_PASSWORD = 'Sup3rSecret!';

export interface E2eContext {
  app: INestApplication<App>;
  prisma: PrismaService;
  module: TestingModule;
}

/**
 * Boots the real AppModule exactly the way main.ts does (prefix, validation pipe, cookies) so
 * e2e specs hit real routes, guards, PostgreSQL and Redis.
 */
export async function createE2eApp(): Promise<E2eContext> {
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication<INestApplication<App>>();
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.setGlobalPrefix('api/v1', { exclude: ['/', 'health'] });
  app.use(cookieParser());
  await app.init();
  return { app, prisma: module.get(PrismaService), module };
}

/** Unique, throwaway email so parallel/repeated runs never collide. */
export function uniqueEmail(tag = 'student'): string {
  return `${tag}.${Date.now()}.${Math.random().toString(36).slice(2)}@example.com`;
}

/** Marks a registered account as email-verified (what clicking the emailed link does). */
export async function verifyEmail(prisma: PrismaService, email: string): Promise<void> {
  await prisma.user.update({ where: { email }, data: { emailVerifiedAt: new Date() } });
}

export interface FixtureUser {
  id: string;
  email: string;
  accessToken: string;
}

/** Inserts a verified account directly (fast, no HTTP) and signs it in through the real login. */
export async function createVerifiedUser(
  ctx: E2eContext,
  role: 'STUDENT' | 'ADMIN',
  email = uniqueEmail(role.toLowerCase()),
): Promise<FixtureUser> {
  const passwordHash = await bcrypt.hash(TEST_PASSWORD, 4);
  const user = await ctx.prisma.user.create({
    data: {
      email,
      passwordHash,
      role,
      firstName: 'Test',
      lastName: role === 'ADMIN' ? 'Admin' : 'Student',
      emailVerifiedAt: new Date(),
    },
  });
  const res = await request(ctx.app.getHttpServer())
    .post('/api/v1/auth/login')
    .send({ email, password: TEST_PASSWORD })
    .expect(200);
  return { id: user.id, email, accessToken: res.body.accessToken as string };
}

/** `Authorization` header value for a fixture user. */
export const bearer = (user: FixtureUser): string => `Bearer ${user.accessToken}`;
