/**
 * @description The Pebble dotted-grid page background (prototype: `radial-gradient(var(--pb-ink)
 * 1.2px, transparent 1.7px)`, 26px tile, 13px offset, 10% opacity) — the same pattern
 * `PebbleStudentShell` paints behind app pages, for full-screen flows outside that shell
 * (onboarding, the suggested roadmap). Absolutely fills its nearest positioned ancestor and
 * ignores pointer events, so the caller's content must sit in a `relative` layer above it.
 */
export function PbDotGrid(): React.JSX.Element {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 opacity-10"
      style={{
        backgroundImage: 'radial-gradient(var(--pb-ink) 1.2px, transparent 1.7px)',
        backgroundSize: '26px 26px',
        backgroundPosition: '13px 13px',
      }}
    />
  );
}
