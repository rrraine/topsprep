import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { describe, expect, it } from 'vitest';
import { UserAwareThrottlerGuard } from './user-aware-throttler.guard.js';

const SECRET = 'a'.repeat(40);

function makeGuard(): { guard: UserAwareThrottlerGuard; jwt: JwtService } {
  const jwt = new JwtService({});
  const guard = new UserAwareThrottlerGuard(
    { throttlers: [{ ttl: 60_000, limit: 120 }] },
    {} as never,
    new Reflector(),
    jwt,
    { jwtAccessSecret: SECRET } as never,
  );
  return { guard, jwt };
}

// `getTracker` is protected; the tests call it through a cast.
const tracker = (guard: UserAwareThrottlerGuard, req: Record<string, unknown>): Promise<string> =>
  (guard as unknown as { getTracker(r: Record<string, unknown>): Promise<string> }).getTracker(req);

describe('UserAwareThrottlerGuard', () => {
  it('counts a valid access token against its account, not the IP', async () => {
    const { guard, jwt } = makeGuard();
    const token = await jwt.signAsync({ sub: 'user_1', type: 'access' }, { secret: SECRET });
    const key = await tracker(guard, {
      headers: { authorization: `Bearer ${token}` },
      ip: '1.2.3.4',
    });
    expect(key).toBe('u:user_1');
  });

  it('gives two students on the same IP separate buckets', async () => {
    const { guard, jwt } = makeGuard();
    const a = await jwt.signAsync({ sub: 'a', type: 'access' }, { secret: SECRET });
    const b = await jwt.signAsync({ sub: 'b', type: 'access' }, { secret: SECRET });
    const keyA = await tracker(guard, { headers: { authorization: `Bearer ${a}` }, ip: '9.9.9.9' });
    const keyB = await tracker(guard, { headers: { authorization: `Bearer ${b}` }, ip: '9.9.9.9' });
    expect(keyA).not.toBe(keyB);
  });

  it('falls back to the IP when there is no token', async () => {
    const { guard } = makeGuard();
    expect(await tracker(guard, { headers: {}, ip: '1.2.3.4' })).toBe('1.2.3.4');
  });

  it('falls back to the IP for a token signed with the wrong secret (cannot forge another bucket)', async () => {
    const { guard, jwt } = makeGuard();
    const forged = await jwt.signAsync(
      { sub: 'victim', type: 'access' },
      { secret: 'b'.repeat(40) },
    );
    expect(
      await tracker(guard, { headers: { authorization: `Bearer ${forged}` }, ip: '5.5.5.5' }),
    ).toBe('5.5.5.5');
  });

  it('falls back to the IP for a refresh token used as a bearer token', async () => {
    const { guard, jwt } = makeGuard();
    const refresh = await jwt.signAsync({ sub: 'user_1', type: 'refresh' }, { secret: SECRET });
    expect(
      await tracker(guard, { headers: { authorization: `Bearer ${refresh}` }, ip: '7.7.7.7' }),
    ).toBe('7.7.7.7');
  });
});
