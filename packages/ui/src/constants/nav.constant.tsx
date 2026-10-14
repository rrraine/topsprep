import { DocumentIcon } from '../components/icons/DocumentIcon';
import { GridIcon } from '../components/icons/GridIcon';
import { HomeIcon } from '../components/icons/HomeIcon';
import { LightbulbIcon } from '../components/icons/LightbulbIcon';
import { MapIcon } from '../components/icons/MapIcon';
import { NodesIcon } from '../components/icons/NodesIcon';
import { UserIcon } from '../components/icons/UserIcon';
import { UserPlusIcon } from '../components/icons/UserPlusIcon';
import type { SidebarNavGroupData } from '../components/nav/SidebarNavGroup';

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
