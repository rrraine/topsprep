import type { PreAssessmentQuestion } from '../components/pre-assessment/PreAssessmentQuestionCard';

/**
 * Static, hand-authored mock question set for the Pre-Assessment quiz UI build. Ten
 * multiple-choice items spread across the four TOPCIT modules (M1–M4). There is no scoring or
 * "correct answer" concept wired up yet — selecting an option only drives the Next button and
 * the visual selected state.
 */
export const DEFAULT_PRE_ASSESSMENT_QUESTIONS: PreAssessmentQuestion[] = [
  {
    id: 'q1',
    category: 'Software Development',
    prompt:
      'Which of the following best describes the purpose of a constructor in object-oriented programming?',
    options: [
      { id: 'a', label: 'A method called when an object is no longer needed' },
      {
        id: 'b',
        label: 'A special method called when an object is created to initialize its state',
      },
      { id: 'c', label: 'A method used to compare two objects for equality' },
      { id: 'd', label: 'A static method that cannot access instance variables' },
    ],
  },
  {
    id: 'q2',
    category: 'Software Development',
    prompt:
      'What is the time complexity of searching for an element in a balanced binary search tree?',
    options: [
      { id: 'a', label: 'O(1)' },
      { id: 'b', label: 'O(n)' },
      { id: 'c', label: 'O(log n)' },
      { id: 'd', label: 'O(n log n)' },
    ],
  },
  {
    id: 'q3',
    category: 'Software Development',
    prompt: "In version control, what does creating a 'branch' primarily allow a developer to do?",
    options: [
      { id: 'a', label: 'Permanently delete previous commit history' },
      { id: 'b', label: 'Work on changes in isolation from the main codebase' },
      { id: 'c', label: 'Automatically deploy code to production' },
      { id: 'd', label: 'Merge two unrelated repositories into one' },
    ],
  },
  {
    id: 'q4',
    category: 'Data Management',
    prompt: 'Which SQL join returns only the rows that have matching values in both tables?',
    options: [
      { id: 'a', label: 'LEFT JOIN' },
      { id: 'b', label: 'RIGHT JOIN' },
      { id: 'c', label: 'INNER JOIN' },
      { id: 'd', label: 'FULL OUTER JOIN' },
    ],
  },
  {
    id: 'q5',
    category: 'Data Management',
    prompt: 'What is the main goal of normalizing a relational database?',
    options: [
      { id: 'a', label: 'To increase data redundancy for faster reads' },
      { id: 'b', label: 'To reduce data redundancy and improve data integrity' },
      { id: 'c', label: 'To remove all foreign key constraints' },
      { id: 'd', label: 'To merge all tables into a single flat table' },
    ],
  },
  {
    id: 'q6',
    category: 'Systems Architecture & Information Security',
    prompt:
      'Which ITIL process is responsible for tracking and recording configuration items (CIs)?',
    options: [
      { id: 'a', label: 'Change Management' },
      { id: 'b', label: 'Incident Management' },
      { id: 'c', label: 'Configuration Management' },
      { id: 'd', label: 'Release Management' },
    ],
  },
  {
    id: 'q7',
    category: 'Systems Architecture & Information Security',
    prompt:
      'Which of the following best describes the principle of "least privilege" in information security?',
    options: [
      { id: 'a', label: 'Granting every user administrator access by default' },
      { id: 'b', label: 'Giving users only the access rights needed to perform their job' },
      { id: 'c', label: 'Disabling all user accounts after business hours' },
      { id: 'd', label: 'Encrypting all traffic regardless of sensitivity' },
    ],
  },
  {
    id: 'q8',
    category: 'Systems Architecture & Information Security',
    prompt: 'At which layer of the OSI model do routers primarily operate?',
    options: [
      { id: 'a', label: 'Layer 1 — Physical' },
      { id: 'b', label: 'Layer 2 — Data Link' },
      { id: 'c', label: 'Layer 3 — Network' },
      { id: 'd', label: 'Layer 7 — Application' },
    ],
  },
  {
    id: 'q9',
    category: 'IT Business',
    prompt: 'In Agile project management, what is the primary purpose of a daily stand-up meeting?',
    options: [
      { id: 'a', label: 'To formally evaluate individual employee performance' },
      { id: 'b', label: 'To synchronize the team on progress, plans, and blockers' },
      { id: 'c', label: 'To finalize the project budget for the sprint' },
      { id: 'd', label: 'To present the product to external stakeholders' },
    ],
  },
  {
    id: 'q10',
    category: 'IT Business',
    prompt: 'Which SDLC phase focuses on identifying and documenting what the system should do?',
    options: [
      { id: 'a', label: 'Requirements Analysis' },
      { id: 'b', label: 'Deployment' },
      { id: 'c', label: 'Maintenance' },
      { id: 'd', label: 'Unit Testing' },
    ],
  },
];
