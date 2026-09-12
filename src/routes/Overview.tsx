import { useNavigate } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import { Button } from '../components/Button';
import { QuotaCard } from '../components/QuotaCard';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { useYearConfigs } from '../hooks/useYearConfigs';
import { buildOverview } from '../lib/quota/overview';
import { resolveYearConfig } from '../lib/quota/yearConfig';
import styles from './Overview.module.css';

/**
 * The real quota screen (QUOTA-01/03/04, CONF-03). One `QuotaCard` per child,
 * each listing both parents as `used / limit` for the current calendar year —
 * the limit always comes from a `year_configs` row via `resolveYearConfig`,
 * never a literal in code. The engine (`src/lib/quota/`) performs all the
 * arithmetic; this component only renders its output (D-03).
 *
 * Task 1 wires the happy path end to end. Loading, error and zero-children
 * states, and the archived-child filter, are Task 2's.
 */
export function Overview() {
  const navigate = useNavigate();
  const children = useChildren();
  const parents = useParents();
  const entries = useEntries();
  const yearConfigs = useYearConfigs();

  const year = todayYmd().slice(0, 4);
  const limits = resolveYearConfig(yearConfigs.data ?? [], Number(year));
  const model = buildOverview({
    entries: entries.data ?? [],
    children: children.data ?? [],
    parents: parents.data ?? [],
    year,
    limits,
  });

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>Overview</h1>
      <Button
        className={styles.cta}
        variant="primary"
        fullWidth
        onClick={() => navigate('/log')}
      >
        Log sick day
      </Button>
      <div className={styles.grid}>
        {model.childCards.map((card) => (
          <QuotaCard
            key={card.childId}
            title={card.childName}
            muted={card.archived}
            rows={card.cells.map((cell) => ({
              id: cell.parentId,
              label: cell.parentName,
              used: cell.used,
              limit: cell.limit,
            }))}
          />
        ))}
      </div>
    </main>
  );
}
