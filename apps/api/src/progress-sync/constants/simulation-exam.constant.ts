/** Seconds of slack after `startedAt + timeLimitMin` during which a Simulation Exam attempt still
 *  accepts an answer — covers the host's own auto-submit at expiry and network latency. */
export const SIMULATION_TIME_GRACE_SECONDS = 30;

/** A timed Simulation Exam attempt is abandoned by the stale sweep once it is this old. A timed
 *  attempt's limit is at most 180 minutes, so by then it is long expired; the gap gives the student
 *  hours to reopen it and be taken straight to their results. */
export const SIMULATION_TIMED_STALE_HOURS = 6;

/** An untimed Simulation Exam attempt can be resumed for this many days (a full paper is a long
 *  sitting and a student may come back the next day). Only after that does the stale sweep abandon
 *  it, so abandoned rows still clear eventually. Ordinary Zen/Targeted sessions keep the 6 hour
 *  `STALE_SESSION_HOURS`. */
export const SIMULATION_UNTIMED_STALE_DAYS = 14;
