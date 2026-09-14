import type { Request } from 'express';
import { INVALID_OAUTH_STATE_MESSAGE, OAUTH_STATE_TTL_MS } from '../constants/auth.constant.js';
import { deriveOAuthStateSigningKey, StatelessOAuthStateStore } from './oauth-state-store.js';

// docs/TO-RESOLVE.md #7 — the CSRF `state` protection for the Google OAuth flow. Everything
// here runs the real store/verify pair against each other rather than mocking Node's crypto, since
// the whole point is that a value minted by `store()` round-trips through `verify()` correctly and
// nothing else does.
describe('StatelessOAuthStateStore', () => {
  const req = {} as Request;

  function makeStore(
    secret = 'a-test-jwt-access-secret-at-least-32-chars',
  ): StatelessOAuthStateStore {
    return new StatelessOAuthStateStore(deriveOAuthStateSigningKey(secret));
  }

  function storeAsync(store: StatelessOAuthStateStore): Promise<string> {
    return new Promise((resolve, reject) => {
      store.store(req, (err, state) => {
        if (err || state === undefined) {
          reject(err ?? new Error('no state returned'));
          return;
        }
        resolve(state);
      });
    });
  }

  function verifyAsync(
    store: StatelessOAuthStateStore,
    state: unknown,
  ): Promise<{ ok: boolean; message?: string }> {
    return new Promise((resolve, reject) => {
      store.verify(req, state, (err, ok, info) => {
        if (err) {
          reject(err);
          return;
        }
        resolve({ ok: ok ?? false, message: info?.message });
      });
    });
  }

  it('verifies a state it just minted', async () => {
    const store = makeStore();
    const state = await storeAsync(store);
    await expect(verifyAsync(store, state)).resolves.toEqual({ ok: true, message: undefined });
  });

  it('mints a different state on every call', async () => {
    const store = makeStore();
    const first = await storeAsync(store);
    const second = await storeAsync(store);
    expect(first).not.toEqual(second);
  });

  it('rejects a state signed with a different key (forged/replayed from another flow)', async () => {
    const state = await storeAsync(makeStore('a-different-secret-at-least-32-characters'));
    await expect(verifyAsync(makeStore(), state)).resolves.toEqual({
      ok: false,
      message: INVALID_OAUTH_STATE_MESSAGE,
    });
  });

  it('rejects a tampered payload even with a structurally valid signature', async () => {
    const store = makeStore();
    const state = await storeAsync(store);
    const [nonce, issuedAt, signature] = state.split('.');
    const tampered = `${nonce}-tampered.${issuedAt}.${signature}`;
    await expect(verifyAsync(store, tampered)).resolves.toEqual({
      ok: false,
      message: INVALID_OAUTH_STATE_MESSAGE,
    });
  });

  it('rejects a missing state', async () => {
    await expect(verifyAsync(makeStore(), undefined)).resolves.toEqual({
      ok: false,
      message: INVALID_OAUTH_STATE_MESSAGE,
    });
  });

  it('rejects a malformed state (wrong number of segments)', async () => {
    await expect(verifyAsync(makeStore(), 'not.a.valid.state.value')).resolves.toEqual({
      ok: false,
      message: INVALID_OAUTH_STATE_MESSAGE,
    });
  });

  it('rejects an expired state', async () => {
    vi.useFakeTimers();
    try {
      const store = makeStore();
      const state = await storeAsync(store);
      vi.advanceTimersByTime(OAUTH_STATE_TTL_MS + 1);
      await expect(verifyAsync(store, state)).resolves.toEqual({
        ok: false,
        message: INVALID_OAUTH_STATE_MESSAGE,
      });
    } finally {
      vi.useRealTimers();
    }
  });

  it('accepts a state right up to the TTL boundary', async () => {
    vi.useFakeTimers();
    try {
      const store = makeStore();
      const state = await storeAsync(store);
      vi.advanceTimersByTime(OAUTH_STATE_TTL_MS - 1);
      await expect(verifyAsync(store, state)).resolves.toEqual({ ok: true, message: undefined });
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('deriveOAuthStateSigningKey', () => {
  it('is deterministic for the same secret', () => {
    const secret = 'a-test-jwt-access-secret-at-least-32-chars';
    expect(deriveOAuthStateSigningKey(secret)).toEqual(deriveOAuthStateSigningKey(secret));
  });

  it('differs across secrets', () => {
    const keyA = deriveOAuthStateSigningKey('a-test-jwt-access-secret-at-least-32-chars');
    const keyB = deriveOAuthStateSigningKey('a-different-secret-at-least-32-characters');
    expect(keyA.equals(keyB)).toBe(false);
  });
});
