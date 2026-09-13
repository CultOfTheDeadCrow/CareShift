import { useNavigate } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import type { Child, Entry } from '../api/types';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { QuotaCard } from '../components/QuotaCard';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { useYearConfigs } from '../hooks/useYearConfigs';
import { isActive } from '../lib/childDisplay';
import { buildOverview } from '../lib/quota/overview';
import { resolveYearConfig } from '../lib/quota/yearConfig';
import styles from './Overview.module.css';

const LOAD_FAILED = "Couldn't load your overview. Check your connection, then retry.";
const EMPTY_HEADING = 'No children yet';
const EMPTY_BODY =
  'Add the children you want to track sick days for, then their quota appears here.';

/** An archived child still gets a card when at least one of its episodes
 *  falls in the viewed year (D-06) — its days still count even though the
 *  child itself is no longer active. Cross-year episodes cannot exist
 *  (Phase 2 LOG-05), so the startDate prefix is the episode's whole year. */
function hasEpisodeInYear(child: Child, entries: Entry[], year: string): boolean {
  return entries.some(
    (entry) => entry.childId === child.id && entry.startDate.slice(0, 4) === year,
  );
}

/**
 * The real quota screen (QUOTA-01/03/04, CONF-03). One `QuotaCard` per
 * relevant child, each listing both parents as `used / limit` for the
 * current calendar year — the limit always comes from a `year_configs` row
 * via `resolveYearConfig`, never a literal in code. The engine
 * (`src/lib/quota/`) performs all the arithmetic; this component only
 * renders its output (D-03).
 */
export function Overview() {
  const navigate = useNavigate();
  const children = useChildren();
  const parents = useParents();
  const entries = useEntries();
  const yearConfigs = useYearConfigs();

  const year = todayYmd().slice(0, 4);

  const loading =
    children.isPending || parents.isPending || entries.isPending || yearConfigs.isPending;

  const failed =
    (children.isError && children.data === undefined) ||
    (parents.isError && parents.data === undefined) ||
    (entries.isError && entries.data === undefined) ||
    (yearConfigs.isError && yearConfigs.data === undefined);

  function retryAll() {
    children.refetch();
    parents.refetch();
    entries.refetch();
    yearConfigs.refetch();
  }

  const entryList = entries.data ?? [];
  const cardChildren = (children.data ?? []).filter(
    (child) => isActive(child) || hasEpisodeInYear(child, entryList, year),
  );

  const limits = resolveYearConfig(yearConfigs.data ?? [], Number(year));
  const model = buildOverview({
    entries: entryList,
    children: cardChildren,
    parents: parents.data ?? [],
    year,
    limits,
  });

  // Zero active children replaces the whole grid (and quick-log CTA) with the
  // empty state pointing to Children (D-08, 03-UI-SPEC). Only decided once
  // loading/failure are resolved, so a slow load never flashes the empty
  // state before the real data arrives.
  const showEmpty = !loading && !failed && cardChildren.length === 0;

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>Overview</h1>

      {showEmpty ? (
        <div className={styles.empty}>
          <h2 className={styles.emptyHeading}>{EMPTY_HEADING}</h2>
          <p className={styles.emptyBody}>{EMPTY_BODY}</p>
          <Button variant="primary" fullWidth onClick={() => navigate('/children')}>
            Go to Children
          </Button>
        </div>
      ) : (
        <>
          <Button
            className={styles.cta}
            variant="primary"
            fullWidth
            onClick={() => navigate('/log')}
          >
            Log sick day
          </Button>

          {loading ? (
            <div className={styles.grid}>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : failed ? (
            <ErrorCard onRetry={retryAll}>{LOAD_FAILED}</ErrorCard>
          ) : (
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
                    state: cell.state,
                    over: cell.over,
                  }))}
                />
              ))}
              {/* The overall-cap card always renders last (D-06), never
                  reordered by any card's state. */}
              <QuotaCard
                title="Overall cap"
                rows={model.capByParent.map((row) => ({
                  id: row.parentId,
                  label: row.parentName,
                  used: row.used,
                  limit: row.cap,
                  state: row.state,
                  over: row.over,
                }))}
              />
            </div>
          )}
        </>
      )}
    </main>
  );
}
