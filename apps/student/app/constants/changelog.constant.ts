/** Brand name shown on public pages. The rebrand renames TOPSPREP to Pebble. */
export const PRODUCT_NAME = 'Pebble';

/**
 * The `###` groups a CHANGELOG.md release can use, in display order. `pnpm changelog:check`
 * rejects any other heading, so keep this in sync with CHANGE_GROUPS in scripts/changelog.mjs.
 */
export const CHANGE_GROUPS = [
  'Everyone',
  'Student',
  'Admin',
  'Mastery',
  'Security',
  'Under the hood',
] as const;

export type ChangeGroup = (typeof CHANGE_GROUPS)[number];

/** Badge label and Pebble colors for each group. Green marks what learners notice. */
export const CHANGE_GROUP_BADGES: Record<ChangeGroup, { label: string; className: string }> = {
  Everyone: {
    label: 'everyone',
    className: 'border-pb-green-200 bg-pb-green-100 text-pb-green-700',
  },
  Student: {
    label: 'student',
    className: 'border-pb-green-200 bg-pb-green-100 text-pb-green-700',
  },
  Mastery: {
    label: 'mastery',
    className: 'border-pb-green-300 bg-pb-green-50 text-pb-green-700',
  },
  Admin: {
    label: 'admin',
    className: 'border-pb-border-strong bg-pb-shade-3 text-pb-ink',
  },
  Security: {
    label: 'security',
    className: 'border-pb-border-strong bg-pb-surface text-pb-ink',
  },
  'Under the hood': {
    label: 'internal',
    className: 'border-pb-border bg-pb-shade-2 text-pb-muted',
  },
};
