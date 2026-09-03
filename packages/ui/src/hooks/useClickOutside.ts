import { useEffect, type RefObject } from 'react';

/**
 * @description Calls `onOutsideClick` when a pointerdown happens outside `ref`'s element. Used to
 * close popovers (Filter by, Column visibility) on outside click, in addition to whatever other
 * dismiss affordance the popover offers.
 * @param ref - Ref to the popover's root element.
 * @param onOutsideClick - Called once per outside pointerdown while the popover is open.
 * @param enabled - Skips attaching the listener when false (e.g. the popover is closed).
 */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  onOutsideClick: () => void,
  enabled: boolean,
): void {
  useEffect(() => {
    if (!enabled) return;

    function handlePointerDown(event: PointerEvent): void {
      if (ref.current && !ref.current.contains(event.target as Node)) {
        onOutsideClick();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [ref, onOutsideClick, enabled]);
}
