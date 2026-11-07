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
    heading: '1. About Pebble',
    paragraphs: [
      'Pebble helps you review for the TOPCIT exam with adaptive practice. It is a capstone project of Cebu Institute of Technology – University, not affiliated with or endorsed by the official TOPCIT program.',
      'Every practice item is written by the Pebble team against the public TOPCIT syllabus — never real exam questions — so results here do not predict an official score.',
    ],
  },
  {
    heading: '2. Your account',
    paragraphs: [
      "Keep your login details private; you're responsible for activity on your account. Your name and email are visible to Pebble administrators so they can manage accounts and help if something goes wrong.",
    ],
  },
  {
    heading: '3. What administrators can see',
    paragraphs: [
      'Administrators can view your answering data — correctness, mastery estimates per domain, Pre-Test and Mock Exam results, roadmap progress, and session activity — for overview purposes only. They never see your password.',
      'Your individual data is never shown to other students. One exception: the Dashboard Benchmark tab shows you an aggregate, anonymized comparison (percentile rank and score distribution) against all users or your region/school, with no individual identities and no numbers for small groups.',
    ],
  },
  {
    heading: '4. Acceptable use',
    paragraphs: [
      'Use Pebble for your own review only. Do not copy, share, or sell practice items, or try to disrupt the service or access other accounts.',
    ],
  },
];
