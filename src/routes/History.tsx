import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { ListRow } from '../components/ListRow';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { isActive } from '../lib/childDisplay';
import { childrenView } from '../lib/childrenViewState';
import { dayCount, dayCountLabel, formatDateRange } from '../lib/entryDisplay';
import { FILTER_ALL, filterEntries, yearOptions } from '../lib/historyFilter';
import styles from './History.module.css';

const LOAD_FAILED = "Couldn't load your sick days. Check your connection, then retry.";
const EMPTY_HEADING = 'No sick days yet';
const EMPTY_BODY =
  'When you log a sick day it shows up here, newest first. You can filter by ' +
  'child, by parent and by year.';
const NO_MATCH = 'No sick days match these filters.';
const CLEAR_FILTERS = 'Clear filters';
const ALL_CHILDREN = 'All children';
const ALL_PARENTS = 'All parents';
const UNKNOWN_CHILD = 'Unknown child';
const UNKNOWN_PARENT = 'Unknown';
const MIDDLE_DOT = '·';

/**
 * The History list (LOG-08) — flat, newest episode first, in the exact order
 * `listEntries` returned (server sort `-start_date,id`, never re-sorted here).
 * Three always-visible filter controls (child / parent / year, D-18) narrow the
 * loaded list through the pure `filterEntries` helper; filtering never reorders.
 * Status badges and the inline status sheet are added in the next task.
 */
export function History() {
  const navigate = useNavigate();
  const entries = useEntries();
  const { data: children = [] } = useChildren();
  const { data: parents = [] } = useParents();

  const currentYear = todayYmd().slice(0, 4);

  // No hidden filter state and no persistence — the defaults (current year, all
  // children, all parents) are re-applied on every visit (D-18).
  const [childFilter, setChildFilter] = useState<string>(FILTER_ALL);
  const [parentFilter, setParentFilter] = useState<string>(FILTER_ALL);
  const [yearFilter, setYearFilter] = useState<string>(currentYear);

  function clearFilters() {
    setChildFilter(FILTER_ALL);
    setParentFilter(FILTER_ALL);
    setYearFilter(currentYear);
  }

  const view = childrenView({
    isPending: entries.isPending,
    isError: entries.isError,
    hasData: entries.data !== undefined,
  });

  const rows = entries.data ?? [];
  const activeChildren = children.filter(isActive);
  const years = yearOptions(rows, currentYear);
  const visibleRows = filterEntries(rows, {
    childId: childFilter,
    parentId: parentFilter,
    year: yearFilter,
  });

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>History</h1>

      <div className={styles.filters}>
        <label className={styles.filter}>
          <span className={styles.filterLabel}>Child</span>
          <select
            className={styles.select}
            value={childFilter}
            onChange={(event) => setChildFilter(event.target.value)}
          >
            <option value={FILTER_ALL}>{ALL_CHILDREN}</option>
            {activeChildren.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.filter}>
          <span className={styles.filterLabel}>Parent</span>
          <select
            className={styles.select}
            value={parentFilter}
            onChange={(event) => setParentFilter(event.target.value)}
          >
            <option value={FILTER_ALL}>{ALL_PARENTS}</option>
            {parents.map((parent) => (
              <option key={parent.id} value={parent.id}>
                {parent.displayName}
              </option>
            ))}
          </select>
        </label>

        <label className={styles.filter}>
          <span className={styles.filterLabel}>Year</span>
          <select
            className={styles.select}
            value={yearFilter}
            onChange={(event) => setYearFilter(event.target.value)}
          >
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
        </label>
      </div>

      {view.status === 'loading' ? (
        <div className={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : null}

      {view.status === 'error' ? (
        <ErrorCard onRetry={() => entries.refetch()}>{LOAD_FAILED}</ErrorCard>
      ) : null}

      {view.status === 'ready' ? (
        <>
          {view.refetchFailed ? (
            <ErrorCard onRetry={() => entries.refetch()}>{LOAD_FAILED}</ErrorCard>
          ) : null}

          {rows.length === 0 ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyHeading}>{EMPTY_HEADING}</h2>
              <p className={styles.emptyBody}>{EMPTY_BODY}</p>
              <Button variant="primary" fullWidth onClick={() => navigate('/log')}>
                Log sick day
              </Button>
            </div>
          ) : visibleRows.length === 0 ? (
            <div className={styles.noMatch}>
              <p className={styles.noMatchLine}>{NO_MATCH}</p>
              <button type="button" className={styles.clearLink} onClick={clearFilters}>
                {CLEAR_FILTERS}
              </button>
            </div>
          ) : (
            <ul className={styles.list}>
              {visibleRows.map((entry) => {
                const childName =
                  children.find((c) => c.id === entry.childId)?.name ?? UNKNOWN_CHILD;
                const parentName =
                  parents.find((p) => p.id === entry.parentId)?.displayName ??
                  UNKNOWN_PARENT;
                const count = dayCount(entry.startDate, entry.endDate);
                return (
                  <li key={entry.id}>
                    <ListRow
                      primary={`${childName} ${MIDDLE_DOT} ${formatDateRange(
                        entry.startDate,
                        entry.endDate,
                      )}`}
                      secondary={`${parentName} ${MIDDLE_DOT} ${dayCountLabel(count)}`}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : null}
    </main>
  );
}
