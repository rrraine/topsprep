import { PRODUCT_NAME } from '../../constants/changelog.constant';

/**
 * @description Pebble mark (three stacked pebbles) plus the lowercase wordmark. Drawn inline to
 * match the rebrand report. Swap in the official SVG once the rebrand assets land in the repo.
 */
export function PebbleLogo(): React.JSX.Element {
  return (
    <span className="inline-flex items-center gap-2 text-pb-ink">
      <svg viewBox="0 0 24 30" aria-hidden="true" className="h-7 w-auto fill-current">
        <circle cx="12" cy="4" r="3" />
        <path d="M14.2 1.2 16.4 0" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        <ellipse cx="12" cy="13.5" rx="7" ry="4" />
        <ellipse cx="12" cy="24.5" rx="10.5" ry="5.5" />
      </svg>
      <span className="font-heading text-xl font-bold lowercase tracking-tight">
        {PRODUCT_NAME}
      </span>
    </span>
  );
}
