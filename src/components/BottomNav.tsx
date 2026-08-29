import { NavLink } from 'react-router-dom';

import { navItems } from '../routes/navItems';
import styles from './BottomNav.module.css';

/**
 * Fixed bottom navigation — white surface, 1px top border, 56px tall. One item
 * per `navItems` entry; each is an icon above a short caption with a 44px
 * minimum tap target. The bar is fixed-count with static labels, so it cannot
 * overflow (no scroll, no overflow menu).
 */
export function BottomNav() {
  return (
    <nav className={styles.nav} aria-label="Primary">
      {navItems.map(({ to, label, Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          className={({ isActive }) =>
            [styles.item, isActive ? styles.active : ''].filter(Boolean).join(' ')
          }
        >
          <Icon className={styles.icon} />
          <span className={styles.label}>{label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
