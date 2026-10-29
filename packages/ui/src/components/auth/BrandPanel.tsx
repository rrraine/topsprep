'use client';

import { useRef } from 'react';
import { usePanelParallax } from '../../hooks/usePanelParallax';
import { CheckIcon } from '../icons/CheckIcon';
import { PebbleMarkIcon } from '../icons/PebbleMarkIcon';
import { TopsPrepMark } from '../icons/TopsPrepMark';
import { AUTH_BRAND_TOKENS, type AuthBrand } from './auth-brand';
import { BrandBubbles } from './BrandBubbles';

export interface SignInFeatureItem {
  title: string;
  description: string;
}

export interface BrandPanelProps {
  brand: AuthBrand;
  logoLabel: string;
  heading: string;
  subheading: string;
  features: SignInFeatureItem[];
}

/**
 * @description Left-hand marketing panel for the sign-in screen: brand mark, headline, and a
 * short feature list over a brand-colored gradient. Hidden below the `lg` breakpoint since the
 * source design is desktop-only.
 * @param props - Brand variant, panel copy, and feature list.
 */
export function BrandPanel({
  brand,
  logoLabel,
  heading,
  subheading,
  features,
}: BrandPanelProps): React.JSX.Element {
  const panelRef = useRef<HTMLDivElement>(null);
  const parallax = usePanelParallax(panelRef);
  const tokens = AUTH_BRAND_TOKENS[brand];

  return (
    <div
      ref={panelRef}
      className={`relative hidden w-[420px] shrink-0 overflow-hidden lg:flex lg:flex-col ${tokens.panelGradient}`}
    >
      <BrandBubbles brand={brand} parallax={parallax} />

      <div className="relative flex flex-col gap-12 p-12">
        <div className="flex items-center gap-2.5">
          <span
            className={`flex size-8 items-center justify-center rounded-lg ${tokens.panelLogoBadge}`}
          >
            {brand === 'pebble' ? (
              <PebbleMarkIcon className="size-5" />
            ) : (
              <TopsPrepMark className="size-5" />
            )}
          </span>
          <p className={tokens.panelLogoText}>{logoLabel}</p>
        </div>

        <div className="flex flex-col gap-4">
          <h1 className={tokens.panelHeading}>{heading}</h1>
          <p className={tokens.panelSubheading}>{subheading}</p>
        </div>
      </div>

      <div className="relative mt-auto flex flex-col gap-4 p-12">
        {features.map((feature) => (
          <div key={feature.title} className="flex items-start gap-3">
            <span
              className={`mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full ${tokens.panelFeatureBadge}`}
            >
              <CheckIcon className="size-2.5" />
            </span>
            <div className="flex flex-col">
              <p className={tokens.panelFeatureTitle}>{feature.title}</p>
              <p className={tokens.panelFeatureDesc}>{feature.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
