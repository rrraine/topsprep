'use client';

import { useState } from 'react';
import { hasSeenTourOnDevice, rememberTourSeen } from '../guided-tour-seen';

/**
 * @description Tour-open state for a screen, auto-opened the first time this account visits this
 * tab on this device (then remembered via `guided-tour-seen` so it doesn't replay on later
 * visits), on top of the existing manual trigger (the shell's "?" button calling `setTourOpen`).
 * `email` arrives as `''` on first render (`useSessionIdentity`'s hydration-safe server snapshot)
 * and then swaps to the real value — this reacts to that change during render ("adjusting state
 * when a prop changes", not a `useEffect`, so it doesn't fire the cascading-render lint rule) by
 * tracking the last `email` it checked and re-deciding whenever that value moves.
 * @param tab - The `GUIDED_TOURS` key for the current screen (e.g. `'dashboard'`).
 * @param email - The signed-in student's email, or `''` before session identity loads.
 */
export function useGuidedTour(tab: string, email: string): [boolean, (open: boolean) => void] {
  const [tourOpen, setTourOpen] = useState(false);
  const [checkedEmail, setCheckedEmail] = useState('');

  if (email && email !== checkedEmail) {
    setCheckedEmail(email);
    if (!hasSeenTourOnDevice(email, tab)) {
      rememberTourSeen(email, tab);
      setTourOpen(true);
    }
  }

  return [tourOpen, setTourOpen];
}
