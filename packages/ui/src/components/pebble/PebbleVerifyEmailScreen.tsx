'use client';

import { CheckCircleIcon } from '../icons/CheckCircleIcon';
import { PbButton } from './PbButton';
import { PebbleAuthShell } from './PebbleAuthScreen';

/** What the verify-email screen is showing: waiting on the API, done, or a dead link. */
export type VerifyEmailScreenStatus = 'verifying' | 'success' | 'invalid-link';

export interface PebbleVerifyEmailScreenProps {
  dark?: boolean;
  status: VerifyEmailScreenStatus;
  onSignIn: () => void;
}

const HEADING_CLASS =
  'text-center text-[34px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink';
const SUBHEADING_CLASS =
  'mx-auto mt-3 mb-6 max-w-[300px] text-center text-[13px] leading-relaxed text-pb-muted';

/**
 * @description Pebble screen behind the emailed `/verify-email?token=...` link, in the same layout
 * as log in / reset password: a "verifying" note while the host app calls the API, a "log in" note
 * on success, or a "link not valid" note for a used, expired or missing token. Purely
 * presentational — the host app owns the token and the API call.
 * @param props - Screen status and the sign-in callback.
 */
export function PebbleVerifyEmailScreen({
  dark = false,
  status,
  onSignIn,
}: PebbleVerifyEmailScreenProps): React.JSX.Element {
  return (
    <PebbleAuthShell dark={dark}>
      {status === 'verifying' ? (
        <>
          <h1 className={HEADING_CLASS}>Verifying your email…</h1>
          <p role="status" className={SUBHEADING_CLASS}>
            Hang tight, this only takes a moment.
          </p>
        </>
      ) : null}

      {status === 'success' ? (
        <>
          <h1 className={HEADING_CLASS}>Email verified</h1>
          <p className={SUBHEADING_CLASS}>Your account is ready.</p>
          <p
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-2xl border border-pb-green-200 bg-pb-green-50 px-4 py-3 text-[13px] leading-relaxed text-pb-ink"
          >
            <CheckCircleIcon className="mt-0.5 size-4 shrink-0 text-pb-green-700" />
            <span>Email verified. You can now log in.</span>
          </p>
          <PbButton type="button" variant="cta" size="lg" fullWidth onClick={onSignIn}>
            Log in
          </PbButton>
        </>
      ) : null}

      {status === 'invalid-link' ? (
        <>
          <h1 className={HEADING_CLASS}>Link not valid</h1>
          <p role="alert" className={SUBHEADING_CLASS}>
            This verification link is invalid or has expired. If you already verified your email,
            you can log in now.
          </p>
          <PbButton type="button" variant="cta" size="lg" fullWidth onClick={onSignIn}>
            Back to log in
          </PbButton>
        </>
      ) : null}
    </PebbleAuthShell>
  );
}
