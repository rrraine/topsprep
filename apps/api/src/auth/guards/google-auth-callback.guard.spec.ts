import { INVALID_OAUTH_STATE_MESSAGE } from '../constants/auth.constant.js';
import { GoogleOAuthCallbackException } from '../exceptions/google-oauth-callback.exception.js';
import { GoogleAuthCallbackGuard } from './google-auth-callback.guard.js';

// GoogleAuthCallbackGuard only overrides handleRequest — the rest of AuthGuard('google') is
// exercised through the real Passport machinery elsewhere (GoogleAuthGuard). This isolates just
// the failure-normalization logic docs/TO-RESOLVE.md #8/#30 depend on: every path out of the
// guard is a GoogleOAuthCallbackException with a specific code, never a bare UnauthorizedException
// or a passthrough of some other error type.
describe('GoogleAuthCallbackGuard', () => {
  const guard = new GoogleAuthCallbackGuard();

  it('passes an already-typed GoogleOAuthCallbackException through unchanged', () => {
    const original = new GoogleOAuthCallbackException('missing_email');
    expect(() => guard.handleRequest(original, false)).toThrow(original);
  });

  it('maps any other error to a server_error GoogleOAuthCallbackException', () => {
    expect.assertions(2);
    try {
      guard.handleRequest(new Error('some infra failure'), false);
    } catch (error) {
      expect(error).toBeInstanceOf(GoogleOAuthCallbackException);
      expect((error as GoogleOAuthCallbackException).errorCode).toBe('server_error');
    }
  });

  it('maps no error + no user (denied consent) to access_denied', () => {
    expect.assertions(2);
    try {
      guard.handleRequest(null, false);
    } catch (error) {
      expect(error).toBeInstanceOf(GoogleOAuthCallbackException);
      expect((error as GoogleOAuthCallbackException).errorCode).toBe('access_denied');
    }
  });

  // docs/TO-RESOLVE.md #7 — a rejected `state` (StatelessOAuthStateStore#verify) reaches the
  // guard in the exact same shape as denied consent (no err, no user), distinguished only by the
  // sentinel `info.message` — must not collapse into the generic access_denied code.
  it('maps no error + no user + the state-store sentinel message to invalid_state', () => {
    expect.assertions(2);
    try {
      guard.handleRequest(null, false, { message: INVALID_OAUTH_STATE_MESSAGE });
    } catch (error) {
      expect(error).toBeInstanceOf(GoogleOAuthCallbackException);
      expect((error as GoogleOAuthCallbackException).errorCode).toBe('invalid_state');
    }
  });

  it('returns the user on success', () => {
    const user = { googleId: 'g-1', email: 'student@example.com', emailVerified: true };
    expect(guard.handleRequest(null, user)).toBe(user);
  });
});
