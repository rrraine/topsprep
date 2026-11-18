'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie } from '@topsprep/ui/session';
import { PbButton, PbWordmark, PebbleMarkIcon, useToast } from '@topsprep/ui';
import { logout } from '../../lib/auth-api';
import { acceptTerms } from '../../lib/onboarding-api';
import { TERMS_NEXT_ALLOWED_PATHS, TERMS_SECTIONS } from '../constants/terms.constant';

// Pixels of slack when deciding the student has scrolled to the end of the terms.
const SCROLL_END_TOLERANCE_PX = 8;

/**
 * @description Terms & Conditions page, shown once right after sign-up — signing up means
 * agreeing to these terms. The student must scroll to the end and tick the checkbox before
 * Accept enables. Nothing is stored server-side: the terms describe what admins can always see,
 * they don't unlock anything. Acceptance is remembered on this device only
 * (`lib/terms-acceptance.ts`) so a later sign-in before onboarding finishes doesn't re-show it. Wrapped in `Suspense` since `useSearchParams` (reading `?next=`)
 * requires a boundary in Next.js.
 */
export default function TermsPage(): React.JSX.Element {
  return (
    <Suspense fallback={null}>
      <TermsContent />
    </Suspense>
  );
}

function TermsContent(): React.JSX.Element {
  const router = useRouter();
  const searchParams = useSearchParams();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [hasReadToEnd, setHasReadToEnd] = useState(false);
  const [isChecked, setIsChecked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const toast = useToast();

  const requestedNext = searchParams.get('next') ?? '';
  const nextPath = TERMS_NEXT_ALLOWED_PATHS.includes(requestedNext) ? requestedNext : '/dashboard';

  function checkScrolledToEnd(): void {
    const box = scrollRef.current;
    if (!box) return;
    if (box.scrollTop + box.clientHeight >= box.scrollHeight - SCROLL_END_TOLERANCE_PX) {
      setHasReadToEnd(true);
    }
  }

  // A tall screen may fit the whole text without scrolling — count that as read.
  useEffect(checkScrolledToEnd, []);

  async function handleAccept(): Promise<void> {
    if (!hasReadToEnd || !isChecked || isSaving) return;
    setIsSaving(true);
    try {
      // Saved on the account, so the terms never reappear on another device.
      await acceptTerms();
      router.replace(nextPath);
    } catch {
      toast.error("We couldn't save your acceptance. Check your connection and try again.");
      setIsSaving(false);
    }
  }

  async function handleDecline(): Promise<void> {
    try {
      await logout();
    } catch {
      // Clear local state regardless — see logout's own doc comment.
    } finally {
      clearAccessToken();
      clearSessionCookie();
      router.replace('/');
    }
  }

  const canAccept = hasReadToEnd && isChecked;

  return (
    <div className="relative flex min-h-screen w-full justify-center bg-pb-surface px-4 py-6 sm:px-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage: 'radial-gradient(var(--pb-ink) 1.2px, transparent 1.7px)',
          backgroundSize: '26px 26px',
          backgroundPosition: '13px 13px',
        }}
      />

      <div className="relative flex w-full max-w-[600px] flex-col gap-4">
        <div className="flex items-center justify-center gap-2.5">
          <PebbleMarkIcon className="h-[30px] w-[26px] text-pb-ink" />
          <PbWordmark className="text-[17px] tracking-[-0.02em]" />
        </div>

        <div className="flex flex-col gap-2 text-center">
          <h1 className="text-[30px] leading-[1.2] font-bold tracking-[-0.02em] text-pb-ink">
            Terms &amp; Conditions
          </h1>
          <p className="text-[13px] leading-relaxed text-pb-muted">
            Please read these terms before you start using Pebble.
          </p>
        </div>

        <div
          ref={scrollRef}
          onScroll={checkScrolledToEnd}
          className="flex max-h-[55vh] flex-col gap-5 overflow-y-auto rounded-[20px] border border-pb-border bg-pb-surface p-6"
        >
          {TERMS_SECTIONS.map((section) => (
            <section key={section.heading} className="flex flex-col gap-2">
              <h2 className="text-[14px] font-bold text-pb-ink">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="text-[13px] leading-relaxed text-pb-muted">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        {!hasReadToEnd ? (
          <p className="text-center text-[12px] text-pb-faint">
            Scroll to the end of the terms to continue.
          </p>
        ) : null}

        <label
          className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-[13px] leading-relaxed transition-colors duration-200 ${
            hasReadToEnd
              ? 'cursor-pointer border-pb-border bg-pb-surface text-pb-ink hover:border-pb-ink'
              : 'cursor-not-allowed border-pb-border bg-pb-surface-2 text-pb-faint'
          }`}
        >
          <input
            type="checkbox"
            checked={isChecked}
            disabled={!hasReadToEnd}
            onChange={(event) => setIsChecked(event.target.checked)}
            className="mt-0.5 size-4 shrink-0 accent-pb-action"
          />
          <span>
            I have read and agree to the Terms &amp; Conditions, including that administrators can
            see my answering data for overview purposes.
          </span>
        </label>

        <div className="flex flex-col gap-2">
          <PbButton
            type="button"
            variant="green"
            size="lg"
            fullWidth
            disabled={!canAccept || isSaving}
            onClick={() => void handleAccept()}
          >
            Accept and continue
          </PbButton>
          <button
            type="button"
            onClick={handleDecline}
            className="h-[42px] text-[13px] font-bold text-pb-red-600 underline underline-offset-[3px]"
          >
            Decline and sign out
          </button>
        </div>
      </div>
    </div>
  );
}
