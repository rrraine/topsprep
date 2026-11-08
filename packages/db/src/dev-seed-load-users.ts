/**
 * Dev-only: creates N verified STUDENT accounts for the load test (`apps/api/test/load`) and writes
 * their ids to `apps/api/test/load/load-users.json`. The accounts have no password (they can't
 * log in) because the load test mints access tokens directly — logging in 200 users from one
 * machine would just trip the login rate limit, which is not what we want to measure.
 *
 * Refuses to run unless DATABASE_URL points at this machine, so it can never seed a real database.
 * Idempotent: re-running reuses existing `load-user-N@loadtest.local` rows.
 *
 *   pnpm --filter @topsprep/db exec tsx src/dev-seed-load-users.ts 200
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { PrismaClient, PrismaPg } from './index.js';

const url = process.env.DATABASE_URL ?? '';
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
  throw new Error('Refusing to seed load users: DATABASE_URL is not a localhost database.');
}

const count = Number(process.argv[2] ?? 200);
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

const emails = Array.from({ length: count }, (_, i) => `load-user-${i + 1}@loadtest.local`);
await prisma.user.createMany({
  data: emails.map((email, i) => ({
    email,
    firstName: 'Load',
    lastName: `User${i + 1}`,
    role: 'STUDENT' as const,
    emailVerifiedAt: new Date(),
    goalCompetencyLevel: 3,
  })),
  skipDuplicates: true,
});
const users = await prisma.user.findMany({
  where: { email: { in: emails } },
  select: { id: true, email: true },
});
const out = resolve(import.meta.dirname, '../../../apps/api/test/load/load-users.json');
writeFileSync(out, JSON.stringify(users.map((u) => u.id)));
console.warn(`Seeded ${users.length} load-test students -> ${out}`);
await prisma.$disconnect();
