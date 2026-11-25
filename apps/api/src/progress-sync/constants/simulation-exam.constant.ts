/** Seconds of slack after `startedAt + timeLimitMin` during which a Simulation Exam attempt still
 *  accepts an answer — covers the host's own auto-submit at expiry and network latency. */
export const SIMULATION_TIME_GRACE_SECONDS = 30;

/** An untimed Simulation Exam attempt can be resumed for this many days (a full paper is a long
 *  sitting and a student may come back the next day). Only after that does the stale sweep abandon
 *  it, so abandoned rows still clear eventually. Ordinary Zen/Targeted sessions keep the 6 hour
 *  `STALE_SESSION_HOURS`. */
export const SIMULATION_UNTIMED_STALE_DAYS = 14;
