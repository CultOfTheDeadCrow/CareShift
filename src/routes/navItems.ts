import type { ComponentType, SVGProps } from 'react';

import { ChildrenIcon, OverviewIcon, SettingsIcon } from '../components/icons';

export interface NavItem {
  /** Route path this item links to. */
  to: string;
  /** Short, static caption — kept brief so the fixed bar cannot overflow. */
  label: string;
  /** The glyph rendered above the caption. */
  Icon: ComponentType<SVGProps<SVGSVGElement>>;
  /** Match this route exactly (used for the index route). */
  end?: boolean;
}

/**
 * The single source of truth for the bottom navigation. BottomNav renders one
 * item per entry rather than hard-coding links.
 *
 * Order matches the 01-UI-SPEC bottom-nav row: Overview, Children, Settings.
 */
export const navItems: NavItem[] = [
  { to: '/', label: 'Overview', Icon: OverviewIcon, end: true },
  { to: '/children', label: 'Children', Icon: ChildrenIcon },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];
