'use client';

import { useGuidedTour, useSessionIdentity, type PbGuidedTourStep } from '@topsprep/ui';
import { useAdminRole } from '../../app/_components/AdminRoleProvider';
import { adminGuidedTour, type AdminTourId } from '../../app/constants/guided-tours.constant';

export interface AdminGuidedTour {
  steps: PbGuidedTourStep[];
  open: boolean;
  /** For the shell's "?" button. */
  start: () => void;
  close: () => void;
}

/**
 * @description A screen's guided tour for the signed-in Admin or Admin reviewer: the role's steps,
 * auto-opened on this account's first visit to the screen on this device (`useGuidedTour`), and
 * re-openable from the shell's "?" button.
 * @param tour - The screen.
 */
export function useAdminGuidedTour(tour: AdminTourId): AdminGuidedTour {
  const role = useAdminRole();
  const email = useSessionIdentity()?.email ?? '';
  const [open, setOpen] = useGuidedTour(tour, email);
  return {
    steps: adminGuidedTour(tour, role),
    open,
    start: () => setOpen(true),
    close: () => setOpen(false),
  };
}
