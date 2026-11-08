import type { Metadata } from 'next';
import Link from 'next/link';
import { SIGN_IN_PATH } from '../constants/auth-routes.constant';
import { PRODUCT_NAME } from '../constants/changelog.constant';
import {
  PRIVACY_CONTACT_EMAIL,
  PRIVACY_EFFECTIVE_DATE,
  PRIVACY_SECTIONS,
} from '../constants/privacy.constant';
import { PebbleLogo } from '../changelog/_components/PebbleLogo';

export const dynamic = 'force-static';

export const metadata: Metadata = {
  title: `Privacy Policy — ${PRODUCT_NAME}`,
  description: `How ${PRODUCT_NAME} collects, uses and protects your information.`,
};

/**
 * @description Public Privacy Policy (/privacy). Open to everyone, signed in or not; proxy.ts never
 * redirects away from it. Google's OAuth consent screen links here, so it must stay public and on
 * the pebble.lorraine.dev domain.
 */
export default function PrivacyPage(): React.JSX.Element {
  return (
    <div className="flex min-h-screen w-full flex-col bg-pb-surface text-pb-ink">
      <header className="sticky top-0 z-30 border-b border-pb-border bg-pb-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href={SIGN_IN_PATH} aria-label={`${PRODUCT_NAME} home`}>
            <PebbleLogo />
          </Link>
          <Link
            href={SIGN_IN_PATH}
            className="inline-flex items-center gap-1.5 rounded-full bg-pb-ink px-4 py-2 text-sm font-semibold text-pb-surface transition-colors hover:bg-pb-ink-hover"
          >
            Open {PRODUCT_NAME}
          </Link>
        </div>
      </header>

      <main className="flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <article className="mx-auto max-w-3xl">
          <h1 className="font-heading text-3xl font-bold tracking-tight sm:text-4xl">
            Privacy Policy
          </h1>
          <p className="mt-2 text-sm text-pb-muted">Effective date: {PRIVACY_EFFECTIVE_DATE}</p>

          <p className="mt-6 text-sm leading-relaxed sm:text-base">
            {PRODUCT_NAME} is a TOPCIT review tool built as a capstone project at Cebu Institute of
            Technology – University. It is not affiliated with or endorsed by the official TOPCIT
            program. This policy explains what information {PRODUCT_NAME} collects, how we use it,
            and the choices you have. We handle personal information in line with the Philippine
            Data Privacy Act of 2012 (Republic Act No. 10173).
          </p>

          {PRIVACY_SECTIONS.map((section) => (
            <section key={section.heading} className="mt-8">
              <h2 className="font-heading text-xl font-bold tracking-tight">{section.heading}</h2>
              {section.paragraphs?.map((paragraph) => (
                <p key={paragraph} className="mt-3 text-sm leading-relaxed sm:text-base">
                  {paragraph}
                </p>
              ))}
              {section.bullets && (
                <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed sm:text-base">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
              {section.closing && (
                <p className="mt-3 text-sm leading-relaxed sm:text-base">{section.closing}</p>
              )}
            </section>
          ))}

          <section className="mt-8">
            <h2 className="font-heading text-xl font-bold tracking-tight">9. Contact us</h2>
            <p className="mt-3 text-sm leading-relaxed sm:text-base">
              {PRODUCT_NAME} project team, Cebu Institute of Technology – University
              <br />
              Email:{' '}
              <a
                href={`mailto:${PRIVACY_CONTACT_EMAIL}`}
                className="font-semibold underline underline-offset-2"
              >
                {PRIVACY_CONTACT_EMAIL}
              </a>
            </p>
          </section>
        </article>
      </main>
    </div>
  );
}
