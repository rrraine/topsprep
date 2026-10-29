import type { ParallaxOffset } from '../../hooks/usePanelParallax';
import type { AuthBrand } from './auth-brand';

export interface BrandBubblesProps {
  brand: AuthBrand;
  /** Raw pixel cursor offset from the panel's center, from `usePanelParallax`. */
  parallax: ParallaxOffset;
}

/**
 * @description Three decorative circles behind the brand panel copy: a slow always-on CSS
 * float/breathe loop per bubble (out of phase via distinct durations/delays), layered under a
 * cursor-driven parallax nudge scaled by each bubble's depth factor — smaller bubbles read as
 * closer to the viewer and move more. The drift/breathe layer and the parallax layer are separate
 * nested elements so their transforms compose instead of one overwriting the other. `motion-safe:`
 * gates both keyframe loops off entirely for `prefers-reduced-motion: reduce`; the parallax offset
 * itself is always {x:0, y:0} for that same preference (and for coarse/touch pointers), since
 * `usePanelParallax` never attaches its listener in either case.
 * @param props - Current parallax offset to apply to each bubble.
 */
export function BrandBubbles({ brand, parallax }: BrandBubblesProps): React.JSX.Element {
  const bubbleBg = brand === 'pebble' ? 'bg-pb-surface' : 'bg-white';
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-10"
      aria-hidden="true"
    >
      {/* Bubble A — largest, sits furthest back: slowest drift, smallest parallax range. */}
      <div
        className="absolute motion-safe:animate-[brand-bubble-drift_10s_ease-in-out_infinite_alternate] [animation-delay:0s] will-change-transform"
        style={{ width: 360, height: 360, top: '1%', left: 170 }}
      >
        <div className="h-full w-full rounded-full opacity-70 will-change-transform motion-safe:animate-[brand-bubble-breathe_14s_ease-in-out_infinite_alternate] [animation-delay:0s]">
          <div
            className={`h-full w-full rounded-full ${bubbleBg} transition-transform duration-500 ease-out will-change-transform`}
            style={{ transform: `translate(${parallax.x * 0.02}px, ${parallax.y * 0.02}px)` }}
          />
        </div>
      </div>

      {/* Bubble B — mid-size, partially off the left edge. */}
      <div
        className="absolute motion-safe:animate-[brand-bubble-drift_8s_ease-in-out_infinite_alternate] [animation-delay:1.2s] will-change-transform"
        style={{ width: 240, height: 240, top: '64%', left: -70 }}
      >
        <div className="h-full w-full rounded-full opacity-70 will-change-transform motion-safe:animate-[brand-bubble-breathe_13s_ease-in-out_infinite_alternate] [animation-delay:2s]">
          <div
            className={`h-full w-full rounded-full ${bubbleBg} transition-transform duration-500 ease-out will-change-transform`}
            style={{ transform: `translate(${parallax.x * 0.05}px, ${parallax.y * 0.05}px)` }}
          />
        </div>
      </div>

      {/* Bubble C — smallest, reads as closest: fastest drift, largest parallax range. */}
      <div
        className="absolute motion-safe:animate-[brand-bubble-drift_12s_ease-in-out_infinite_alternate] [animation-delay:0.6s] will-change-transform"
        style={{ width: 160, height: 160, top: '41%', left: 120 }}
      >
        <div className="h-full w-full rounded-full opacity-70 will-change-transform motion-safe:animate-[brand-bubble-breathe_14s_ease-in-out_infinite_alternate] [animation-delay:1s]">
          <div
            className={`h-full w-full rounded-full ${bubbleBg} transition-transform duration-500 ease-out will-change-transform`}
            style={{ transform: `translate(${parallax.x * 0.08}px, ${parallax.y * 0.08}px)` }}
          />
        </div>
      </div>
    </div>
  );
}
