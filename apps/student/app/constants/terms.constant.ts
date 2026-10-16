/** Where `/terms` may send the student after they accept — anything else falls back to `/dashboard`. */
export const TERMS_NEXT_ALLOWED_PATHS: readonly string[] = ['/onboarding', '/dashboard'];

export interface TermsSection {
  heading: string;
  paragraphs: string[];
}

/**
 * Terms & Conditions text shown on `/terms` after sign-up. Section 3 must stay in line with what
 * `GET /admin/users/:id` actually exposes, and with PREPCIT-SRS.md's Security NFR.
 */
export const TERMS_SECTIONS: TermsSection[] = [
  {
    heading: '1. About TOPSPREP',
    paragraphs: [
      'TOPSPREP is a study tool that helps you review for the TOPCIT exam with adaptive practice. It is a capstone project of Cebu Institute of Technology – University and is not affiliated with or endorsed by the official TOPCIT program.',
      'Every practice item is written by the TOPSPREP team against the public TOPCIT syllabus. None of them are real TOPCIT exam questions, and your results here do not predict an official score.',
    ],
  },
  {
    heading: '2. Your account',
    paragraphs: [
      'Keep your login details private. You are responsible for activity on your account. Your name and email are visible to TOPSPREP administrators so they can manage accounts and help you if something goes wrong.',
    ],
  },
  {
    heading: '3. What administrators can see',
    paragraphs: [
      'By signing up, you agree that TOPSPREP administrators may view data related only to your answering, for overview purposes. This means:',
      '• Your answers and whether they were correct, your mastery estimates per topic and subject, your Pre-Test and Mock Exam results, your study roadmap progress, and how many practice sessions you completed and when.',
      'Administrators use this to understand how the platform is helping students and to improve the content. They do not see your password, and your data is never shown to other students — TOPSPREP has no leaderboards or rankings.',
    ],
  },
  {
    heading: '4. Acceptable use',
    paragraphs: [
      'Use TOPSPREP for your own review only. Do not copy, share, or sell practice items, and do not try to disrupt the service or access other accounts.',
    ],
  },
];
