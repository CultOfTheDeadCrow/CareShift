import { useNavigate } from 'react-router-dom';

import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { ListRow } from '../components/ListRow';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { childrenView } from '../lib/childrenViewState';
import { dayCount, dayCountLabel, formatDateRange } from '../lib/entryDisplay';
import styles from './History.module.css';

const LOAD_FAILED = "Couldn't load your sick days. Check your connection, then retry.";
const EMPTY_HEADING = 'No sick days yet';
const EMPTY_BODY =
  'When you log a sick day it shows up here, newest first. You can filter by ' +
  'child, by parent and by year.';
const UNKNOWN_CHILD = 'Unknown child';
const UNKNOWN_PARENT = 'Unknown';
const MIDDLE_DOT = '·';

/**
 * The History list (LOG-08) — flat, newest episode first, in the exact order
 * `listEntries` returned (server sort `-start_date,id`, never re-sorted here).
 * Filters, status badges and the inline status sheet are plans 02-02 / 02-03.
 */
export function History() {
  const navigate = useNavigate();
  const entries = useEntries();
  const { data: children = [] } = useChildren();
  const { data: parents = [] } = useParents();

  const view = childrenView({
    isPending: entries.isPending,
    isError: entries.isError,
    hasData: entries.data !== undefined,
  });

  const rows = entries.data ?? [];

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>History</h1>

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
          ) : (
            <ul className={styles.list}>
              {rows.map((entry) => {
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
