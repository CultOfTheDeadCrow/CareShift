import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import type { Child, Entry } from '../api/types';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { NeedsAttentionList } from '../components/NeedsAttentionList';
import { QuotaCard } from '../components/QuotaCard';
import { SkeletonRow } from '../components/SkeletonRow';
import { YearSwitcher } from '../components/YearSwitcher';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { useYearConfigs } from '../hooks/useYearConfigs';
import { isActive } from '../lib/childDisplay';
import { buildOverview } from '../lib/quota/overview';
import { overviewYearOptions } from '../lib/quota/yearOptions';
import { resolveYearConfig } from '../lib/quota/yearConfig';
import styles from './Overview.module.css';

const LOAD_FAILED = "Couldn't load your overview. Check your connection, then retry.";
const EMPTY_HEADING = 'No children yet';
const EMPTY_BODY =
  'Add the children you want to track sick days for, then their quota appears here.';
// WR-02: distinct from EMPTY_BODY above — shown when the household DOES have
// children on record, but none of them qualify for a card in the selected
// year (e.g. every child has since been archived and none has an episode in
// this year). Saying "No children yet" here would be actively misleading.
const NO_CARDS_FOR_YEAR = 'No quota to show for this year — try a different year.';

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
 * The real quota screen (QUOTA-01/03/04/05/06, CONF-03, ALERT-03/04). A year
 * switcher drives every downstream derivation — the grid, the near/at-limit/
 * over flags, and the needs-attention list all come from one `buildOverview`
 * call for the selected year (D-10). The engine (`src/lib/quota/`) performs
 * all the arithmetic; this component only renders its output (D-03).
 */
export function Overview() {
  const navigate = useNavigate();
  const children = useChildren();
  const parents = useParents();
  const entries = useEntries();
  const yearConfigs = useYearConfigs();

  const currentYear = todayYmd().slice(0, 4);
  // Defaults to the current calendar year on every load — no persisted
  // last-viewed year (D-09/QUOTA-06, Pitfall 6: 1 January is a non-event).
  const [selectedYear, setSelectedYear] = useState<string>(currentYear);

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
  const configList = yearConfigs.data ?? [];
  const cardChildren = (children.data ?? []).filter(
    (child) => isActive(child) || hasEpisodeInYear(child, entryList, selectedYear),
  );

  // The switcher's own option list always keys off today's real year, not
  // the currently-viewed one — switching years never changes what's
  // switchable (D-09).
  const availableYears = overviewYearOptions(entryList, configList, currentYear);
  const limits = resolveYearConfig(configList, Number(selectedYear));
  const model = buildOverview({
    entries: entryList,
    children: cardChildren,
    parents: parents.data ?? [],
    year: selectedYear,
    limits,
  });

  // Zero children on record at all replaces the whole grid (and quick-log
  // CTA) with the empty state pointing to Children (D-08, 03-UI-SPEC). Only
  // decided once loading/failure are resolved, so a slow load never flashes
  // the empty state before the real data arrives.
  //
  // This is gated on the household having zero children at all
  // (`children.data`), not on `cardChildren` — a household whose children
  // are all archived (and have no episode in the selected year) would
  // otherwise fall into `cardChildren.length === 0` too, and wrongly show
  // "No children yet" even though children exist (WR-02).
  const totalChildrenCount = children.data?.length ?? 0;
  const showEmpty = !loading && !failed && totalChildrenCount === 0;
  // Children exist, but none qualify for a card in the selected year —
  // render a distinct, non-misleading message instead of the empty grid.
  const showNoCardsForYear =
    !loading && !failed && totalChildrenCount > 0 && cardChildren.length === 0;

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

          <YearSwitcher
            year={selectedYear}
            availableYears={availableYears}
            onChange={setSelectedYear}
          />

          {!loading && !failed && limits?.isInherited ? (
            <p className={styles.inheritedNote}>
              {`Showing ${limits.sourceYear}'s limits — `}
              <Link to="/settings" className={styles.inheritedLink}>
                {`set ${selectedYear}'s in Settings`}
              </Link>
            </p>
          ) : null}

          {loading ? (
            <div className={styles.grid}>
              <SkeletonRow />
              <SkeletonRow />
              <SkeletonRow />
            </div>
          ) : failed ? (
            <ErrorCard onRetry={retryAll}>{LOAD_FAILED}</ErrorCard>
          ) : showNoCardsForYear ? (
            <p className={styles.emptyBody}>{NO_CARDS_FOR_YEAR}</p>
          ) : (
            <>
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

              <NeedsAttentionList rows={model.attention} />
            </>
          )}
        </>
      )}
    </main>
  );
}
