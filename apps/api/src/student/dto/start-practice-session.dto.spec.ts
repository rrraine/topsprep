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
});
