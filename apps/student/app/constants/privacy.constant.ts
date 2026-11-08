/** Date shown at the top of `/privacy`. Update it whenever the policy text changes. */
export const PRIVACY_EFFECTIVE_DATE = 'November 8, 2026';

/** Contact address for privacy requests (see, correct or delete your data). */
export const PRIVACY_CONTACT_EMAIL = 'paradero730@gmail.com';

export interface PrivacySection {
  heading: string;
  paragraphs?: string[];
  bullets?: string[];
  closing?: string;
}

/**
 * Privacy Policy text shown on the public `/privacy` page, and linked from the Google OAuth
 * consent screen (Google requires the policy on an authorized domain). Keep it in line with what
 * the `User` model actually stores, with `TERMS_SECTIONS` (what admins can see), and with the
 * services listed in docs/DEPLOYMENT.md.
 */
export const PRIVACY_SECTIONS: PrivacySection[] = [
  {
    heading: '1. Information we collect',
    bullets: [
      'Account information: your first and last name and email address. If you sign up with a password, we store only a secure hash of it, never the password itself.',
      'Google sign-in: if you choose "Continue with Google", we receive your name, email address and Google account ID from Google. We only request the basic "email" and "profile" permissions. We do not get access to your Gmail, Drive, contacts or any other Google data.',
      'Profile and study goals: your school and region, your target TOPCIT exam date, goal competency level, study days and session length, if you provide them.',
      'Learning activity: your answers to practice, pre-assessment and Mock Exam questions, whether they were correct, the code and diagrams you submit, your mastery estimates per topic, your study plan progress, and when you completed sessions.',
      'Technical information: a sign-in cookie and data saved in your browser that keep you logged in and remember your settings. We do not use advertising or third-party tracking cookies.',
    ],
  },
  {
    heading: '2. How we use your information',
    bullets: [
      'To create and secure your account and let you sign in.',
      'To personalize your study plan, practice questions and progress reports.',
      'To send account emails, such as password reset links.',
      'To let Pebble administrators manage accounts, help you with problems, and improve the practice content.',
      'To evaluate Pebble as part of our capstone research. Any results we report are summarized and do not identify individual students.',
    ],
    closing: 'We do not sell your information, and we do not use it for advertising.',
  },
  {
    heading: '3. Who can see your information',
    bullets: [
      'Pebble administrators (the project team) can see your name, email and learning activity. They cannot see your password.',
      'Other students never see your individual data. Pebble has no leaderboards or public rankings. The Dashboard Benchmark tab shows anonymized, aggregate Mock Exam statistics (percentile rank and score distribution) for all users, your region or your school. It never shows anyone’s name or individual score, and small groups show no numbers.',
      'Service providers that run Pebble for us, only as needed to provide the service: Amazon Web Services (server hosting, Singapore), Neon (database, Singapore), Vercel (website hosting), Resend (account emails), Google Gemini (AI explanations and feedback on written answers; the question and your answer text are sent to generate the response), and Google (only if you use Google sign-in).',
    ],
    closing: 'We may also disclose information if required by law.',
  },
  {
    heading: '4. How we protect your information',
    paragraphs: [
      'All connections to Pebble use HTTPS encryption. Passwords are hashed, access to administrator features is restricted to the project team, and our servers and database are protected by access controls.',
    ],
  },
  {
    heading: '5. How long we keep your information',
    paragraphs: [
      'We keep your account and learning activity while your account is active and for the duration of the capstone project. You can ask us to delete your account at any time, and we will delete your personal information unless we must keep it by law.',
    ],
  },
  {
    heading: '6. Your rights',
    paragraphs: [
      'You can ask to see, correct, download or delete your personal information, or object to how we use it. To make a request, email us at the address below. We will respond within a reasonable time.',
    ],
  },
  {
    heading: '7. Children',
    paragraphs: [
      'Pebble is intended for college students preparing for TOPCIT and is not directed at children under 13.',
    ],
  },
  {
    heading: '8. Changes to this policy',
    paragraphs: [
      'We may update this policy. When we do, we will change the effective date above, and we will tell users about significant changes inside Pebble.',
    ],
  },
];
