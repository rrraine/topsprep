import type { ReactNode } from 'react';
import { ADMIN_AUTH_FEATURES, ADMIN_AUTH_PANEL } from '../../constants/sign-in.constant';
import { PebbleIcon } from '../brand/PebbleIcon';
import { PebbleLogo } from '../brand/PebbleLogo';
import { ThemedImage } from '../brand/ThemedImage';
import { ThemeToggleButton } from '../brand/ThemeToggleButton';

/** Where each floating feature card sits over the illustration (Pebble login reference). */
const FEATURE_POSITIONS = [
  'left-0 top-6 sm:-left-4',
  'right-0 top-[42%] sm:-right-5',
  'left-0 bottom-3 sm:-left-2',
];

/**
 * @description Pebble auth page layout (Admin sign-in, forgot and reset password): the form column
 * with the logo on the left, and the green illustration panel with feature cards on the right.
 * The two columns wrap into one below ~900px, with the form first. A theme button sits top-left.
 * @param props - The form column's content (heading, form, links).
 */
export function AdminAuthLayout({ children }: { children: ReactNode }): React.JSX.Element {
  return (
    <div className="relative grid min-h-screen grid-cols-[repeat(auto-fit,minmax(min(100%,440px),1fr))] gap-6 overflow-hidden bg-pb-surface p-4 sm:p-6">
      <div aria-hidden="true" className="pb-dots absolute inset-0" />
      <ThemeToggleButton className="absolute top-4 left-4 z-10 sm:top-10 sm:left-10" />

      <div className="relative flex items-center justify-center px-2 pt-16 pb-8 sm:px-6 sm:py-12">
        <div className="flex w-full max-w-[380px] flex-col">
          <div className="mb-9 flex justify-center">
            <PebbleLogo size="md" />
          </div>
          {children}
        </div>
      </div>

      <div className="relative flex flex-col items-center justify-center gap-7 overflow-hidden rounded-[24px] bg-pb-green-50 px-6 py-10 sm:px-9 sm:py-11 lg:min-h-[580px]">
        <div className="flex max-w-[460px] flex-col items-center gap-3 text-center">
          <span className="rounded-full border border-pb-green-200 bg-pb-surface px-3 py-1.5 text-xs font-medium text-pb-green-700">
            {ADMIN_AUTH_PANEL.chip}
          </span>
          <h2 className="text-[26px] leading-tight font-bold tracking-[-0.02em] text-balance sm:text-[30px]">
            {ADMIN_AUTH_PANEL.headingLead}{' '}
            <span className="rounded bg-pb-green-100 px-1.5 text-pb-green-700">
              {ADMIN_AUTH_PANEL.headingHighlight}
            </span>
          </h2>
          <p className="text-[13px] leading-relaxed text-pb-muted text-pretty">
            {ADMIN_AUTH_PANEL.subheading}
          </p>
        </div>

        <div className="relative h-[300px] w-full max-w-[480px] sm:h-[360px]">
          {/* Education illustration by Storyset (storyset.com/education) */}
          <ThemedImage
            name="studying-bro"
            alt="Person studying at a desk"
            width={480}
            height={360}
            className="size-full object-contain"
          />
          {ADMIN_AUTH_FEATURES.map((feature, index) => (
            <div
              key={feature.title}
              className={`pointer-events-none absolute flex w-[200px] items-center gap-3 rounded-[18px] border border-pb-border bg-pb-surface px-4 py-3.5 ${FEATURE_POSITIONS[index]}`}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-pb-green-50">
                <PebbleIcon name={feature.icon} className="size-6" />
              </span>
              <div className="min-w-0">
                <p className="text-[13px] leading-tight font-bold">{feature.title}</p>
                <p className="mt-0.5 text-[11px] leading-snug text-pb-muted">
                  {feature.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
