import { useEffect, type RefObject } from 'react';

/**
 * @description Calls `onOutsideClick` when a pointerdown happens outside `ref`'s element. Used to
 * close popovers (Filter by, Column visibility) on outside click, in addition to whatever other
 * dismiss affordance the popover offers.
 * @param ref - Ref to the popover's root element.
 * @param onOutsideClick - Called once per outside pointerdown while the popover is open.
 * @param enabled - Skips attaching the listener when false (e.g. the popover is closed).
 * @param ignoreRef - An element whose clicks don't count as outside — typically the trigger
 *   button, which toggles the popover itself. Without it, clicking the trigger to close would
 *   close here first and then reopen in the trigger's own click handler.
 */
export function useClickOutside(
  ref: RefObject<HTMLElement | null>,
  onOutsideClick: () => void,
  enabled: boolean,
  ignoreRef?: RefObject<HTMLElement | null>,
): void {
  useEffect(() => {
    if (!enabled) return;

    function handlePointerDown(event: PointerEvent): void {
      const target = event.target as Node;
      if (ignoreRef?.current?.contains(target)) return;
      if (ref.current && !ref.current.contains(target)) {
        onOutsideClick();
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [ref, onOutsideClick, enabled, ignoreRef]);
}
