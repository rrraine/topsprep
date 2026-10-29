/**
 * Path of the Library overview endpoint, relative to `API_BASE_URL`. Owned by `student/`
 * (`apps/api/src/student/student.controller.ts#getLibraryOverview`) — returns the whole
 * published question bank, syllabus-ordered, with this student's own mastery and per-item last
 * result. See `LibraryOverview` in `@topsprep/types` for the exact response shape.
 */
export const LIBRARY_OVERVIEW_ENDPOINT = '/student/library';

/** Mastery below this percent is "Weak" (docs/UI Design Standards.md §2.3's `weakThreshold`,
 *  default 55). Not yet admin-configurable — see the Standards doc's note on the default. */
export const LIBRARY_WEAK_THRESHOLD = 55;

/** 55–74% is "Building", 75%+ is "Strong" (Standards §2.3). */
export const LIBRARY_STRONG_THRESHOLD = 75;
