import type { MasteryBand } from '@topsprep/types';

/**
 * Path of the Admin dashboard overview endpoint, relative to `API_BASE_URL`. Owned by the
 * `admin/` backend module (`apps/api/src/admin/`) and guarded by `JwtAuthGuard`/`RolesGuard('ADMIN')`,
 * so a request needs an `Authorization: Bearer <token>` header (attached in `dashboard-api.ts`).
 */
export const ADMIN_DASHBOARD_OVERVIEW_ENDPOINT = '/admin/dashboard/overview';

/** How many weakest and strongest topics the "All modules" view lists. */
export const MASTERY_HIGHLIGHT_COUNT = 3;

/** Shown in the filter pills before data arrives, or if the response has no modules. */
export const FALLBACK_MODULE_CODES = ['M1', 'M2', 'M3', 'M4'];

/** Label, bar color and legend swatch for each band, weakest first (Standards §2.3). */
export const MASTERY_BAND_META: Record<MasteryBand, { label: string; fill: string }> = {
  weak: { label: 'Weak', fill: 'bg-pb-red-300' },
  building: { label: 'Building', fill: 'bg-pb-green-300' },
  strong: { label: 'Strong', fill: 'bg-pb-green-500' },
};

export const MASTERY_BAND_ORDER: MasteryBand[] = ['weak', 'building', 'strong'];
