import type { StudentItemContent } from '@topsprep/types';

/** Item type labels on the Simulation Exam's Mock-Exam-style screen — the same wording the Mock
 *  Exam's own questions carry (`typeLabel`), so the two question lists read alike. */
export const SIMULATION_ITEM_TYPE_LABEL: Record<StudentItemContent['type'], string> = {
  'multiple-choice': 'Multiple choice',
  'short-answer': 'Short answer',
  description: 'Descriptive',
  'critical-thinking': 'Critical thinking',
  diagram: 'Diagram design',
  code: 'Program design',
};

/** The header's title and quit control on the Simulation Exam screen. */
export const SIMULATION_EXAM_TITLE = 'Simulation Exam';
export const SIMULATION_EXIT_LABEL = 'Leave the simulation exam';

/** The header chip: which feedback mode the attempt runs in. */
export const SIMULATION_CHECK_CHIP: Record<'each' | 'end', string> = {
  each: 'Feedback after each',
  end: 'Feedback at the end',
};

/** "Leave the simulation exam?" — leaving never submits: the attempt resumes from the Review page. */
export const SIMULATION_EXIT_TITLE = 'Leave the simulation exam?';
export const SIMULATION_EXIT_DESCRIPTION =
  'Your answers so far are saved. You can resume this attempt from the Review page.';
export const SIMULATION_EXIT_TIMED_DESCRIPTION =
  "Your answers so far are saved, but the timer can't be paused — it keeps running while you're away, and the attempt is submitted when time runs out.";

/** The unanswered-questions submit dialog's body. */
export const SIMULATION_SUBMIT_DESCRIPTION =
  "Unanswered questions score 0 points. You can't change your answers after submitting.";

/** How long finishing waits for answers still being saved before it submits anyway. */
export const SIMULATION_FINISH_SAVE_WAIT_MS = 10_000;
