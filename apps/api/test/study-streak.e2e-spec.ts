import { ProgressSyncService } from '../src/progress-sync/index.js';
import { type E2eContext, createE2eApp, createVerifiedUser } from './helpers/e2e-app.js';

// Module C (Study Streak): the streak is computed over Asia/Manila calendar days from real
// completed sessions stored in PostgreSQL. Case ids match docs/Final_Project_Documentation.pdf.
describe('Study streak (e2e)', () => {
  let ctx: E2eContext;
  let userId: string;
  let progress: ProgressSyncService;

  const manilaToday = (): string =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila' }).format(new Date());
  /** Manila wall-clock `time` on the day `offset` days from today, as a real instant. */
  const at = (offset: number, time = '12:00:00'): Date => {
    const base = new Date(`${manilaToday()}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() + offset);
    return new Date(`${base.toISOString().slice(0, 10)}T${time}+08:00`);
  };
  const submitted = (completedAt: Date) => ({
    userId,
    mode: 'ZEN' as const,
    status: 'SUBMITTED' as const,
    startedAt: completedAt,
    completedAt,
  });
  const addDays = async (offsets: number[], time?: string): Promise<void> => {
    await ctx.prisma.practiceSession.createMany({
      data: offsets.map((o) => submitted(at(o, time))),
    });
  };
  const run = () => progress.getStudyActivitySummary(userId);

  beforeAll(async () => {
    ctx = await createE2eApp();
    progress = ctx.module.get(ProgressSyncService);
    userId = (await createVerifiedUser(ctx, 'STUDENT')).id;
  });

  beforeEach(async () => {
    await ctx.prisma.practiceSession.deleteMany({ where: { userId } });
  });

  afterAll(async () => {
    await ctx.prisma.practiceSession.deleteMany({ where: { userId } });
    await ctx.prisma.user.deleteMany({ where: { id: userId } });
    await ctx.app.close();
  });

  it('STK-18 counts two consecutive days (today and yesterday)', async () => {
    await addDays([0, -1]);
    expect((await run()).currentStreakDays).toBe(2);
  });

  it('STK-19 counts a week-long streak ending today', async () => {
    await addDays([0, -1, -2, -3, -4, -5, -6]);
    expect((await run()).currentStreakDays).toBe(7);
  });

  it.each([
    ['STK-21', 399, 399],
    ['STK-22', 400, 400],
    ['STK-23', 401, 400],
  ])('%s: %i consecutive days give a streak of %i (lookback cap)', async (_id, days, expected) => {
    await addDays(
      Array.from({ length: days }, (_, i) => -i),
      '08:00:00',
    );
    expect((await run()).currentStreakDays).toBe(expected);
  });

  it('STK-24 treats 23:59:59 Manila as belonging to that day (counts as yesterday)', async () => {
    await addDays([-1], '23:59:59');
    expect((await run()).currentStreakDays).toBe(1);
  });

  it('STK-25 treats 00:00:00 Manila as the start of the new day (counts as today)', async () => {
    await addDays([0], '00:00:00');
    const summary = await run();
    expect(summary.currentStreakDays).toBe(1);
    expect(summary.activeDaysThisWeek).toBeGreaterThanOrEqual(1);
  });

  it('STK-26 does not count in-progress or abandoned sessions', async () => {
    await ctx.prisma.practiceSession.createMany({
      data: [
        { userId, mode: 'ZEN', status: 'IN_PROGRESS', startedAt: at(0) },
        { userId, mode: 'ZEN', status: 'ABANDONED', startedAt: at(0) },
      ],
    });
    const summary = await run();
    expect(summary.currentStreakDays).toBe(0);
    expect(summary.hasData).toBe(false);
  });

  it('STK-27 counts several sessions on one day as a single streak day', async () => {
    await addDays([0, 0, 0]);
    const summary = await run();
    expect(summary.currentStreakDays).toBe(1);
    expect(summary.completedSessionCount).toBe(3);
  });
});
