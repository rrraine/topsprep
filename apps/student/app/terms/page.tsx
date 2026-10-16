'use client';

import { Suspense, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { clearAccessToken } from '@topsprep/ui/auth-token';
import { clearSessionCookie, getSessionIdentity } from '@topsprep/ui/session';
import { logout } from '../../lib/auth-api';
import { rememberTermsAccepted } from '../../lib/terms-acceptance';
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

  function handleAccept(): void {
    if (!hasReadToEnd || !isChecked) return;
    // Read in the click handler (not during render), so there's no hydration concern here.
    const email = getSessionIdentity()?.email;
    if (email) rememberTermsAccepted(email);
    router.replace(nextPath);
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
    <div className="flex min-h-screen w-full justify-center bg-cream px-4 py-8 sm:px-6">
      <div className="flex w-full max-w-[560px] flex-col gap-5">
        <div className="flex flex-col gap-1.5 text-center">
          <h1 className="font-heading text-xl font-bold text-[#101828]">Terms &amp; Conditions</h1>
          <p className="text-sm leading-relaxed text-[#99a1af]">
            Please read these terms before you start using TOPSPREP.
          </p>
        </div>

        <div
          ref={scrollRef}
          onScroll={checkScrolledToEnd}
          className="flex max-h-[55vh] flex-col gap-5 overflow-y-auto rounded-2xl bg-white p-5 shadow-sm"
        >
          {TERMS_SECTIONS.map((section) => (
            <section key={section.heading} className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-[#101828]">{section.heading}</h2>
              {section.paragraphs.map((paragraph) => (
                <p key={paragraph} className="text-sm leading-relaxed text-[#4a5565]">
                  {paragraph}
                </p>
              ))}
            </section>
          ))}
        </div>

        {!hasReadToEnd ? (
          <p className="text-center text-xs text-[#99a1af]">
            Scroll to the end of the terms to continue.
          </p>
        ) : null}

        <label
          className={`flex items-start gap-3 text-sm ${
            hasReadToEnd ? 'cursor-pointer text-[#101828]' : 'cursor-not-allowed text-[#99a1af]'
          }`}
        >
          <input
            type="checkbox"
            checked={isChecked}
            disabled={!hasReadToEnd}
            onChange={(event) => setIsChecked(event.target.checked)}
            className="mt-0.5 size-4 accent-gold"
          />
          <span>
            I have read and agree to the Terms &amp; Conditions, including that administrators can
            see my answering data for overview purposes.
          </span>
        </label>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            disabled={!canAccept}
            onClick={handleAccept}
            className={`h-11 w-full rounded-full text-sm font-semibold transition-colors duration-150 ${
              canAccept
                ? 'bg-gold text-[#101828] hover:bg-gold/90'
                : 'cursor-not-allowed bg-gold/40 text-[#101828]/40'
            }`}
          >
            Accept and Continue
          </button>
          <button
            type="button"
            onClick={handleDecline}
            className="h-10 w-full text-sm text-[#99a1af] transition-colors hover:text-[#4a5565]"
          >
            Decline and sign out
          </button>
        </div>
      </div>
    </div>
  );
}
