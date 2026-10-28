import type { PebbleIconName } from '../_components/brand/PebbleIcon';

export interface AdminAuthFeature {
  title: string;
  description: string;
  icon: PebbleIconName;
}

/** The three floating cards on the auth screens' illustration panel. */
export const ADMIN_AUTH_FEATURES: AdminAuthFeature[] = [
  {
    title: 'Content Authoring',
    description: 'Draft and manage the practice item bank',
    icon: 'lib',
  },
  {
    title: 'Review Queue',
    description: 'Approve AI-drafted items before they go live',
    icon: 'plan',
  },
  {
    title: 'Program Analytics',
    description: 'Track aggregate student progress trends',
    icon: 'progress',
  },
];

/** Copy for the illustration panel shared by sign-in, forgot-password, and reset-password. */
export const ADMIN_AUTH_PANEL = {
  chip: 'Pebble Admin',
  headingLead: 'Admin panel for',
  headingHighlight: 'Pebble',
  subheading:
    'Manage the content bank, review AI-drafted items, and oversee student progress analytics for TOPCIT exam prep.',
};
