import type { ComponentType, SVGProps } from 'react';

import { OverviewIcon, SettingsIcon } from '../components/icons';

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
 * Plan 01-03 appends the Children entry here, next to the `/children` route it
 * adds — at this commit the nav accurately describes the app that exists
 * (Overview + Settings).
 */
export const navItems: NavItem[] = [
  { to: '/', label: 'Overview', Icon: OverviewIcon, end: true },
  { to: '/settings', label: 'Settings', Icon: SettingsIcon },
];
