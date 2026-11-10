/**
 * Zen/Targeted's shared per-account AI-grading budget (`StudentService.chargeAiGradingBudget`,
 * `AI_GRADING_LIMIT` per `AI_GRADING_WINDOW_MS`) — how many more AI-graded (Description/Critical
 * Thinking) answers this account can submit before the rolling window blocks it. Powers the
 * tokens-left bar shown in the Zen/Targeted session header, the Dashboard and the Review tab.
 * Mock Exam has its own separate post-submission cooldown (`MockExamEligibility`), never this
 * budget.
 */
export interface AiGradingBudgetStatus {
  /** AI-graded answers left in the current window. */
  remaining: number;
  /** The window's total allowance. */
  limit: number;
  /** `remaining / limit`, 0-100, rounded — what the bar fills to. */
  percentRemaining: number;
  /** Seconds until the window's hit count resets to 0. `0` while nothing is counting down yet
   *  (no AI-graded answer submitted this window). */
  resetsInSeconds: number;
  /** `false` once the AI Gateway's last call failed on a quota-exhaustion signal — app-wide (the
   *  external AI API's quota isn't per-account), not this account's own budget. The bar shows a
   *  fixed "not available" state instead of the usual remaining/limit numbers while this is
   *  `false`, regardless of how much of this account's own budget is left. */
  available: boolean;
}
