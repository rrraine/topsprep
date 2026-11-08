'use client';

import { useEffect } from 'react';

/**
 * @description Global Enter/Space → click handler for any `role="button"` element that doesn't
 * handle keys itself (Standards §9: "A global key handler turns Enter/Space into a click for any
 * `[role=button]` that doesn't handle keys itself."). `PbCard`'s clickable variant already
 * handles its own keys, so this is a safety net for anything else marked `role="button"`.
 * Mount once near the app root (`StudentAppShell`) — it's a no-op side-effect component.
 */
export function PbA11yGlobalKeys(): null {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent): void {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      const target = event.target as HTMLElement | null;
      if (!target || target.getAttribute('role') !== 'button') return;
      if (target.tagName === 'BUTTON' || target.tagName === 'A') return;
      event.preventDefault();
      target.click();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  return null;
}
