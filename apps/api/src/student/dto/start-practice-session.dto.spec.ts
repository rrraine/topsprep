import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { StartPracticeSessionDto } from './start-practice-session.dto.js';

// The same options `main.ts` registers globally.
const pipe = new ValidationPipe({ whitelist: true, transform: true });
const validate = (body: unknown): Promise<StartPracticeSessionDto> =>
  pipe.transform(body, { type: 'body', metatype: StartPracticeSessionDto });

const ordinary = {
  domain: 'M1',
  subtopicIds: ['3f2b8c1e-5d4a-4b6f-8a9c-1d2e3f4a5b6c'],
  types: [],
  count: 5,
  timeLimitMin: 0,
  check: 'each',
};
const playground = {
  domain: '',
  subtopicIds: [],
  types: ['critical-thinking'],
  count: 3,
  timeLimitMin: 0,
  check: 'each',
  practicalOnly: true,
};

describe('StartPracticeSessionDto', () => {
  it('accepts the Practical Playground payload and keeps practicalOnly', async () => {
    const dto = await validate({ mode: 'TARGETED', config: playground });
    expect(dto.config?.practicalOnly).toBe(true);
  });

  it('still accepts an ordinary config', async () => {
    await expect(validate({ mode: 'TARGETED', config: ordinary })).resolves.toBeDefined();
  });

  it('still rejects an ordinary config with empty subtopicIds', async () => {
    await expect(
      validate({ mode: 'TARGETED', config: { ...ordinary, subtopicIds: [] } }),
    ).rejects.toThrow(BadRequestException);
  });

  it('still rejects an ordinary config with an empty domain', async () => {
    await expect(
      validate({ mode: 'TARGETED', config: { ...ordinary, domain: '' } }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects a non-boolean practicalOnly', async () => {
    await expect(
      validate({ mode: 'TARGETED', config: { ...playground, practicalOnly: 'yes' } }),
    ).rejects.toThrow(BadRequestException);
  });
  describe('Simulation Exam config', () => {
    const exam = '0192e7a0-0000-7000-8000-000000000001';
    const simulation = {
      domain: '',
      subtopicIds: [],
      types: [],
      count: 75,
      timeLimitMin: 120,
      check: 'end',
      simulationExamId: exam,
    };
    const accepts = (config: Record<string, unknown>) => validate({ mode: 'TARGETED', config });
    const rejects = (config: Record<string, unknown>) =>
      expect(accepts(config)).rejects.toThrow(BadRequestException);

    it('keeps simulationExamId through the real pipe (not stripped by whitelist)', async () => {
      const dto = await accepts(simulation);
      expect(dto.config?.simulationExamId).toBe(exam);
      expect(dto.config?.timeLimitMin).toBe(120);
      expect(dto.config?.check).toBe('end');
    });

    it('needs no domain, subtopics, types or count (the paper fixes them)', async () => {
      const { domain, subtopicIds, types, count, ...bare } = simulation;
      void domain;
      void subtopicIds;
      void types;
      void count;
      await expect(accepts(bare)).resolves.toBeDefined();
    });

    it.each([0, 60, 90, 120, 180])('accepts a %i minute limit for a simulation', async (min) => {
      await expect(accepts({ ...simulation, timeLimitMin: min })).resolves.toBeDefined();
    });

    it.each([5, 10, 45, 240])('rejects a %i minute limit for a simulation', async (min) => {
      await rejects({ ...simulation, timeLimitMin: min });
    });

    it.each([90, 120, 180])('rejects %i minutes on an ordinary config', async (min) => {
      await rejects({ ...ordinary, timeLimitMin: min });
    });

    it('keeps the ordinary limits unchanged', async () => {
      for (const min of [0, 5, 10, 20, 30, 60]) {
        await expect(accepts({ ...ordinary, timeLimitMin: min })).resolves.toBeDefined();
      }
    });

    it('rejects a non-UUID simulationExamId', async () => {
      await rejects({ ...simulation, simulationExamId: 'not-a-uuid' });
    });

    it('rejects a bad check mode', async () => {
      await rejects({ ...simulation, check: 'sometimes' });
    });
  });
});
