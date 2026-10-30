import { BarChartIcon } from '../components/icons/BarChartIcon';
import { CalendarIcon } from '../components/icons/CalendarIcon';
import { DocumentIcon } from '../components/icons/DocumentIcon';
import { GearIcon } from '../components/icons/GearIcon';
import { GridIcon } from '../components/icons/GridIcon';
import { HomeIcon } from '../components/icons/HomeIcon';
import { LibraryIcon } from '../components/icons/LibraryIcon';
import { LightbulbIcon } from '../components/icons/LightbulbIcon';
import { MapIcon } from '../components/icons/MapIcon';
import { NodesIcon } from '../components/icons/NodesIcon';
import { PencilIcon } from '../components/icons/PencilIcon';
import { UserIcon } from '../components/icons/UserIcon';
import { UserPlusIcon } from '../components/icons/UserPlusIcon';
import type { SidebarNavGroupData } from '../components/nav/SidebarNavGroup';
import type { PbSidebarNavItem } from '../components/pebble/PbSidebarNav';

export const DEFAULT_STUDENT_NAV_GROUPS: SidebarNavGroupData[] = [
  {
    label: 'Study',
    items: [
      { id: 'home', label: 'Home', icon: <HomeIcon className="size-full" /> },
      { id: 'study-plan', label: 'Study Plan', icon: <MapIcon className="size-full" /> },
      { id: 'concepts', label: 'Concepts', icon: <LightbulbIcon className="size-full" /> },
      { id: 'practice', label: 'Practice', icon: <DocumentIcon className="size-full" /> },
      { id: 'progress', label: 'Progress', icon: <NodesIcon className="size-full" /> },
    ],
  },
];

/**
 * Pebble student sidebar nav (prototype's `isApp` aside `nav` list — Dashboard · Study plan ·
 * Library · Review · Progress · Settings). Replaces `DEFAULT_STUDENT_NAV_GROUPS` above for the
 * rebranded `PebbleStudentShell`; that export stays only for reference/rollback. The prototype
 * has no separate "Concepts" item — Library supersedes its syllabus-browsing role — so `/concepts`
 * is left routable (deep links still work) but isn't in the nav. See docs/UI Design
 * Standards.md §6.16 and the plan's Phase 1.4 note.
 */
export const PEBBLE_STUDENT_NAV_ITEMS: PbSidebarNavItem[] = [
  { id: 'home', label: 'Dashboard', icon: <HomeIcon className="size-full" /> },
  { id: 'study-plan', label: 'Study plan', icon: <CalendarIcon className="size-full" /> },
  { id: 'library', label: 'Library', icon: <LibraryIcon className="size-full" /> },
  { id: 'practice', label: 'Review', icon: <PencilIcon className="size-full" /> },
  { id: 'progress', label: 'Progress', icon: <BarChartIcon className="size-full" /> },
  { id: 'settings', label: 'Settings', icon: <GearIcon className="size-full" /> },
];

export const DEFAULT_ADMIN_NAV_GROUPS: SidebarNavGroupData[] = [
  {
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: <GridIcon className="size-full" /> },
      { id: 'content-bank', label: 'Content Bank', icon: <DocumentIcon className="size-full" /> },
      {
        id: 'user-management',
        label: 'User Management',
        icon: <UserPlusIcon className="size-full" />,
      },
      { id: 'profile', label: 'Profile', icon: <UserIcon className="size-full" /> },
    ],
  },
];
