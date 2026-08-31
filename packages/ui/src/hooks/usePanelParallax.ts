'use client';

import { useEffect, useRef, useState } from 'react';

export interface ParallaxOffset {
  x: number;
  y: number;
}

const IDLE_OFFSET: ParallaxOffset = { x: 0, y: 0 };

/**
 * @description Tracks cursor position relative to a container element's center, throttled to at
 * most one state update per animation frame. Returns a raw pixel offset from center for driving
 * subtle parallax transforms — callers scale it per-element (e.g. by a small depth factor).
 * Never attaches listeners (and always returns idle {x:0, y:0}) when the user prefers reduced
 * motion or is on a coarse (touch) pointer. Eases back to idle when the cursor leaves the
 * container — pair the returned offset with a CSS `transition` on the consumer for the ease.
 * @param containerRef - Ref to the element whose bounds define the parallax origin.
 */
export function usePanelParallax(
  containerRef: React.RefObject<HTMLElement | null>,
): ParallaxOffset {
  const [offset, setOffset] = useState<ParallaxOffset>(IDLE_OFFSET);
  const frameRef = useRef<number | null>(null);
  const latestPointRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    if (prefersReducedMotion || isCoarsePointer) return;

    function handleMouseMove(event: MouseEvent): void {
      latestPointRef.current = { x: event.clientX, y: event.clientY };
      if (frameRef.current !== null) return;

      frameRef.current = requestAnimationFrame(() => {
        frameRef.current = null;
        if (!latestPointRef.current || !container) return;
        const rect = container.getBoundingClientRect();
        setOffset({
          x: latestPointRef.current.x - rect.left - rect.width / 2,
          y: latestPointRef.current.y - rect.top - rect.height / 2,
        });
      });
    }

    function handleMouseLeave(): void {
      setOffset(IDLE_OFFSET);
    }

    container.addEventListener('mousemove', handleMouseMove);
    container.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      container.removeEventListener('mousemove', handleMouseMove);
      container.removeEventListener('mouseleave', handleMouseLeave);
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current);
    };
  }, [containerRef]);

  return offset;
}
