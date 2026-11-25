/** Seconds of slack after `startedAt + timeLimitMin` during which a Simulation Exam attempt still
 *  accepts an answer — covers the host's own auto-submit at expiry and network latency. */
export const SIMULATION_TIME_GRACE_SECONDS = 30;
