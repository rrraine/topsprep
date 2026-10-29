import { redirect } from 'next/navigation';

/**
 * `/profile` is superseded by `/account/:tab` (SCREEN_SPECS.md §S14 — Profile/Study
 * Goal/Settings/Privacy as separate tabs, not one page). Kept as a redirect rather than deleted
 * so old links/bookmarks still land somewhere sensible — see CLOSED_DECISIONS.md § API-ENDPOINTS
 * ("route map": existing routes stay, `/account/:tab` is the only addition).
 */
export default function ProfilePage(): never {
  redirect('/account/profile');
}
