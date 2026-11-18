import request from 'supertest';
import {
  type E2eContext,
  type FixtureUser,
  bearer,
  createE2eApp,
  createVerifiedUser,
} from './helpers/e2e-app.js';

// Module B (Exam Goal and Countdown): PATCH /student/profile/exam-goal through the real HTTP
// stack, guards and PostgreSQL. Case ids match docs/Final_Project_Documentation.pdf (E.1).
describe('Exam goal (e2e)', () => {
  let ctx: E2eContext;
  let student: FixtureUser;
  const userIds: string[] = [];

  const dayKey = (d: Date, tz?: string): string =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  /** Calendar date string `days` away from today in Asia/Manila (the app's study-day zone). */
  const manilaDay = (days: number): string => {
    const base = new Date(`${dayKey(new Date(), 'Asia/Manila')}T00:00:00Z`);
    base.setUTCDate(base.getUTCDate() + days);
    return base.toISOString().slice(0, 10);
  };
  /** UTC calendar date `years` ahead plus `days`, used for the 5-year ceiling. */
  const utcYearsAhead = (years: number, days: number): string => {
    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() + years);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };

  const patch = (body: Record<string, unknown>) =>
    request(ctx.app.getHttpServer())
      .patch('/api/v1/student/profile/exam-goal')
      .set('Authorization', bearer(student))
      .send(body);

  const stored = async (): Promise<{ date: string | null; level: number | null }> => {
    const u = await ctx.prisma.user.findUniqueOrThrow({ where: { id: student.id } });
    // An official ExamDate row would land in targetExamDate; any other date is stored in
    // customTargetExamDate (the exam_dates table is empty in a fresh database).
    const date = u.targetExamDate ?? u.customTargetExamDate;
    return { date: date ? date.toISOString().slice(0, 10) : null, level: u.goalCompetencyLevel };
  };

  beforeAll(async () => {
    ctx = await createE2eApp();
    student = await createVerifiedUser(ctx, 'STUDENT');
    userIds.push(student.id);
  });

  beforeEach(async () => {
    // Baseline: goal level 2 and an exam date 30 days out.
    await ctx.prisma.user.update({
      where: { id: student.id },
      data: {
        goalCompetencyLevel: 2,
        targetExamDate: null,
        customTargetExamDate: new Date(`${manilaDay(30)}T00:00:00Z`),
      },
    });
  });

  afterAll(async () => {
    await ctx.prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await ctx.app.close();
  });

  it('rejects an unauthenticated request with 401', async () => {
    await request(ctx.app.getHttpServer())
      .patch('/api/v1/student/profile/exam-goal')
      .send({})
      .expect(401);
  });

  it('EXM-01 sets a nominal goal level and leaves the date alone', async () => {
    const before = await stored();
    await patch({ goalCompetencyLevel: 3 }).expect(204);
    expect(await stored()).toEqual({ date: before.date, level: 3 });
  });

  it('EXM-02 rejects a goal level of 0 with a "not less than 1" message', async () => {
    const res = await patch({ goalCompetencyLevel: 0 }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain('must not be less than 1');
    expect((await stored()).level).toBe(2);
  });

  it.each([
    ['EXM-03', 1],
    ['EXM-04', 2],
    ['EXM-05', 4],
    ['EXM-06', 5],
  ])('%s accepts goal level %i', async (_id, level) => {
    await patch({ goalCompetencyLevel: level }).expect(204);
    expect((await stored()).level).toBe(level);
  });

  it('EXM-07 rejects a goal level of 6 with a "not greater than 5" message', async () => {
    const res = await patch({ goalCompetencyLevel: 6 }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain('must not be greater than 5');
  });

  it('EXM-08 rejects a non-integer goal level', async () => {
    const res = await patch({ goalCompetencyLevel: 3.5 }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain('must be an integer number');
  });

  it('EXM-09 rejects a non-date string and keeps the stored date', async () => {
    const before = await stored();
    await patch({ targetExamDate: 'next month' }).expect(400);
    expect(await stored()).toEqual(before);
  });

  it('EXM-10 rejects yesterday as being in the past', async () => {
    const res = await patch({ targetExamDate: manilaDay(-1) }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain('targetExamDate cannot be in the past');
  });

  it.each([
    ['EXM-11', 0],
    ['EXM-12', 1],
    ['EXM-13', 60],
  ])('%s accepts an exam date %i day(s) from today (Manila)', async (_id, offset) => {
    const date = manilaDay(offset);
    const levelBefore = (await stored()).level;
    await patch({ targetExamDate: date }).expect(204);
    expect(await stored()).toEqual({ date, level: levelBefore });
  });

  it.each([
    ['EXM-14', -1],
    ['EXM-15', 0],
  ])('%s accepts a date at the 5-year ceiling (offset %i day)', async (_id, offset) => {
    await patch({ targetExamDate: utcYearsAhead(5, offset) }).expect(204);
  });

  it('EXM-16 rejects a date one day past the 5-year ceiling', async () => {
    const res = await patch({ targetExamDate: utcYearsAhead(5, 1) }).expect(400);
    expect(JSON.stringify(res.body.message)).toContain(
      'targetExamDate cannot be more than 5 years out',
    );
  });

  it('EXM-17 clears the exam date when it is explicitly null', async () => {
    await patch({ targetExamDate: null }).expect(204);
    expect((await stored()).date).toBeNull();
  });

  it('EXM-18 treats an empty update as a no-op', async () => {
    const before = await stored();
    await patch({}).expect(204);
    expect(await stored()).toEqual(before);
  });

  it('EXM-19 rejects an unparseable date at the HTTP boundary too', async () => {
    await patch({ targetExamDate: 'not-a-date' }).expect(400);
  });
});
