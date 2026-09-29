/** Exact number of test cases a Coding item's uploaded JSON file must contain — the authoring
 *  UI's checker rejects any other count rather than silently accepting a partial/padded set. */
export const CODING_TEST_CASE_COUNT = 25;

/** Inclusive bounds on `CodingContentData.totalScore` — Performance tasks are worth 40–100 points,
 *  admin-set per item rather than the fixed amount other item types use. */
export const MIN_CODING_TOTAL_SCORE = 40;
export const MAX_CODING_TOTAL_SCORE = 100;
