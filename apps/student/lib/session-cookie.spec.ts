import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_COOKIE_NAME,
  AUTH_REMEMBER_COOKIE_NAME,
  clearSessionCookie,
  renewSessionCookie,
  setSessionCookie,
} from '@topsprep/ui/session';

/** A tiny cookie jar: remembers name → raw attributes, drops a cookie written with max-age=0. */
function installFakeDocument(): { writes: string[]; names: () => string[] } {
  const jar = new Map<string, string>();
  const writes: string[] = [];
  const fake = {
    get cookie(): string {
      return [...jar.keys()]
        .map((name) => `${name}=${jar.get(name)?.split(';')[0] ?? ''}`)
        .join('; ');
    },
    set cookie(line: string) {
      writes.push(line);
      const [pair = ''] = line.split(';');
      const name = pair.slice(0, pair.indexOf('='));
      if (/max-age=0(;|$)/.test(line)) jar.delete(name);
      else jar.set(name, line.slice(pair.indexOf('=') + 1));
    },
  };
  vi.stubGlobal('document', fake);
  return { writes, names: () => [...jar.keys()] };
}

describe('session cookies and "Remember me"', () => {
  let cookies: ReturnType<typeof installFakeDocument>;

  beforeEach(() => {
    cookies = installFakeDocument();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('persists the session cookies for a remembered login', () => {
    setSessionCookie('student' as never, undefined, { remember: true });

    const sessionWrite = cookies.writes.find((line) => line.startsWith(`${AUTH_COOKIE_NAME}=`));
    expect(sessionWrite).toMatch(/max-age=\d+/);
    expect(cookies.names()).toContain(AUTH_REMEMBER_COOKIE_NAME);
  });

  it('writes session-only cookies (no max-age) when Remember me is unchecked', () => {
    setSessionCookie('student' as never, undefined, { remember: false });

    const sessionWrite = cookies.writes.find((line) => line.startsWith(`${AUTH_COOKIE_NAME}=`));
    expect(sessionWrite).not.toMatch(/max-age/);
    expect(cookies.names()).not.toContain(AUTH_REMEMBER_COOKIE_NAME);
  });

  it('never turns a session-only login into a persistent one when the token refreshes', () => {
    setSessionCookie('student' as never, undefined, { remember: false });
    const before = cookies.writes.length;

    renewSessionCookie();

    expect(cookies.writes.length).toBe(before);
  });

  it('extends a remembered login when the token refreshes', () => {
    setSessionCookie('student' as never, undefined, { remember: true });
    const before = cookies.writes.length;

    renewSessionCookie();

    expect(cookies.writes.length).toBeGreaterThan(before);
  });

  it('clears the remember marker on sign-out', () => {
    setSessionCookie('student' as never, undefined, { remember: true });
    clearSessionCookie();

    expect(cookies.names()).not.toContain(AUTH_REMEMBER_COOKIE_NAME);
  });
});
