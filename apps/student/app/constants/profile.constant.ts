/**
 * Path of the Student profile overview endpoint, relative to `API_BASE_URL`. Not yet implemented
 * on the backend, so requests currently 404 and the page falls back to its all-empty overview.
 * See `StudentProfileOverview` in `@topsprep/types` for the exact response shape backend devs
 * should target — and note that `firstName`/`lastName`/`program`/`university` have no backing
 * field on `SafeUser` yet, so this endpoint likely needs a schema change before it can return
 * anything but `email`.
 */
export const STUDENT_PROFILE_OVERVIEW_ENDPOINT = '/student/profile/overview';
