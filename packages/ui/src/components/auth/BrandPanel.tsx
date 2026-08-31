'use client';

import { useRef } from 'react';
import { usePanelParallax } from '../../hooks/usePanelParallax';
import { CheckIcon } from '../icons/CheckIcon';
import { TopsPrepMark } from '../icons/TopsPrepMark';
import { BrandBubbles } from './BrandBubbles';

export interface SignInFeatureItem {
  title: string;
  description: string;
}

export interface BrandPanelProps {
  logoLabel: string;
  heading: string;
  subheading: string;
  features: SignInFeatureItem[];
}

/**
 * @description Left-hand marketing panel for the sign-in screen: brand mark, headline, and a
 * short feature list over a gold-to-navy gradient. Hidden below the `lg` breakpoint since the
 * source design is desktop-only.
 * @param props - Panel copy and feature list.
 */
export function BrandPanel({
  logoLabel,
  heading,
  subheading,
  features,
}: BrandPanelProps): React.JSX.Element {
  const panelRef = useRef<HTMLDivElement>(null);
  const parallax = usePanelParallax(panelRef);

  return (
    <div
      ref={panelRef}
      className="relative hidden w-[420px] shrink-0 overflow-hidden bg-[linear-gradient(123deg,var(--color-gold)_6%,var(--color-navy)_59%,var(--color-navy-dark)_94%)] lg:flex lg:flex-col"
    >
      <BrandBubbles parallax={parallax} />

      <div className="relative flex flex-col gap-12 p-12">
        <div className="flex items-center gap-2.5">
          <span className="flex size-8 items-center justify-center rounded-lg bg-white/20">
            <TopsPrepMark className="size-5" />
          </span>
          <p className="font-heading text-lg font-bold tracking-tight text-white">{logoLabel}</p>
        </div>

        <div className="flex flex-col gap-4">
          <h1 className="font-heading text-[30px] leading-[1.25] font-bold text-white">
            {heading}
          </h1>
          <p className="text-sm leading-relaxed text-white/80">{subheading}</p>
        </div>
      </div>

      <div className="relative mt-auto flex flex-col gap-4 p-12">
        {features.map((feature) => (
          <div key={feature.title} className="flex items-start gap-3">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-white/20 text-white">
              <CheckIcon className="size-2.5" />
            </span>
            <div className="flex flex-col">
              <p className="text-sm font-medium text-white">{feature.title}</p>
              <p className="text-xs text-white/60">{feature.description}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
