import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { ListRow } from '../components/ListRow';
import { SkeletonRow } from '../components/SkeletonRow';
import { StatusBadge } from '../components/StatusBadge';
import { StatusSheet } from '../components/StatusSheet';
import { useChildren } from '../hooks/useChildren';
import { entriesQueryKey, useEntries, useEntryMutations } from '../hooks/useEntries';
import type { Entry, NoteStatus, SubmissionStatus } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { isActive } from '../lib/childDisplay';
import { childrenView } from '../lib/childrenViewState';
import { dayCount, dayCountLabel, formatDateRange } from '../lib/entryDisplay';
import { NOTE_OPTIONS, SUBMISSION_OPTIONS } from '../lib/entryStatus';
import { FILTER_ALL, filterEntries, yearOptions } from '../lib/historyFilter';
import styles from './History.module.css';

const LOAD_FAILED = "Couldn't load your sick days. Check your connection, then retry.";
const EMPTY_HEADING = 'No sick days yet';
const EMPTY_BODY =
  'When you log a sick day it shows up here, newest first. You can filter by ' +
  'child, by parent and by year.';
const NO_MATCH = 'No sick days match these filters.';
const CLEAR_FILTERS = 'Clear filters';
const STATUS_UPDATE_FAILED =
  "Couldn't update the status. Check your connection and try again.";
const ALL_CHILDREN = 'All children';
const ALL_PARENTS = 'All parents';
const UNKNOWN_CHILD = 'Unknown child';
const UNKNOWN_PARENT = 'Unknown';
const MIDDLE_DOT = '·';

/** Per-episode optimistic status while an inline write is in flight or has just
 *  failed. Empty once the write is confirmed / the ['entries'] refetch catches up. */
type StatusOverride = { noteStatus?: NoteStatus; submissionStatus?: SubmissionStatus };

function noteBadgeLabel(value: NoteStatus): string {
  return NOTE_OPTIONS.find((option) => option.value === value)?.badgeLabel ?? '';
}

function submissionBadgeLabel(value: SubmissionStatus): string {
  return SUBMISSION_OPTIONS.find((option) => option.value === value)?.badgeLabel ?? '';
}

/**
 * The History list (LOG-08) — flat, newest episode first, in the exact order
 * `listEntries` returned (server sort `-start_date,id`, never re-sorted here).
 * Three always-visible filter controls (child / parent / year, D-18) narrow the
 * loaded list through the pure `filterEntries` helper; filtering never reorders.
 * Each row is a link into the `/log` edit view (D-19) plus a badge meta-row that
 * opens the inline `StatusSheet` (D-20 / DOC-03) — two sibling tap zones.
 */
export function History() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const entries = useEntries();
  const { edit } = useEntryMutations();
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

  // The episode whose status sheet is open, and the optimistic status values
  // shared by the sheet and that row's badges.
  const [sheetId, setSheetId] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, StatusOverride>>({});

  function effective(entry: Entry): {
    noteStatus: NoteStatus;
    submissionStatus: SubmissionStatus;
  } {
    const over = overrides[entry.id];
    return {
      noteStatus: over?.noteStatus ?? entry.noteStatus,
      submissionStatus: over?.submissionStatus ?? entry.submissionStatus,
    };
  }

  function openSheet(id: string) {
    edit.reset();
    setSheetId(id);
  }

  function closeSheet() {
    edit.reset();
    setSheetId(null);
  }

  function setOverride(entryId: string, patch: StatusOverride) {
    setOverrides((current) => ({
      ...current,
      [entryId]: { ...current[entryId], ...patch },
    }));
  }

  function clearOverride(entryId: string, key: keyof StatusOverride) {
    setOverrides((current) => {
      if (!current[entryId]) return current;
      const next = { ...current[entryId] };
      delete next[key];
      const map = { ...current };
      if (Object.keys(next).length === 0) delete map[entryId];
      else map[entryId] = next;
      return map;
    });
  }

  // On a confirmed write, patch the single changed key straight into the cached
  // row so the optimistic override can be dropped without a flash of the stale
  // value; the hook's own invalidate still refetches behind this.
  function applyToCache(entryId: string, patch: StatusOverride) {
    queryClient.setQueryData<Entry[]>(entriesQueryKey, (old) =>
      old?.map((row) => (row.id === entryId ? { ...row, ...patch } : row)),
    );
  }

  function changeNote(entry: Entry, value: NoteStatus) {
    const previous = effective(entry).noteStatus;
    // A repeat tap on the already-selected radio is a no-op — no mutation, so it
    // cannot churn the record's updated timestamp (DOC-03 idempotency).
    if (value === previous) return;
    edit.reset();
    setOverride(entry.id, { noteStatus: value });
    edit.mutate(
      { id: entry.id, patch: { noteStatus: value } },
      {
        onSuccess: () => {
          applyToCache(entry.id, { noteStatus: value });
          clearOverride(entry.id, 'noteStatus');
        },
        onError: () => setOverride(entry.id, { noteStatus: previous }),
      },
    );
  }

  function changeSubmission(entry: Entry, value: SubmissionStatus) {
    const previous = effective(entry).submissionStatus;
    if (value === previous) return;
    edit.reset();
    setOverride(entry.id, { submissionStatus: value });
    edit.mutate(
      { id: entry.id, patch: { submissionStatus: value } },
      {
        onSuccess: () => {
          applyToCache(entry.id, { submissionStatus: value });
          clearOverride(entry.id, 'submissionStatus');
        },
        onError: () => setOverride(entry.id, { submissionStatus: previous }),
      },
    );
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

  const sheetEntry = sheetId ? rows.find((entry) => entry.id === sheetId) ?? null : null;
  const sheetStatus = sheetEntry ? effective(sheetEntry) : null;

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
                const range = formatDateRange(entry.startDate, entry.endDate);
                const status = effective(entry);
                return (
                  <li key={entry.id} className={styles.item}>
                    <Link to={`/log?id=${entry.id}`} className={styles.rowLink}>
                      <ListRow
                        primary={`${childName} ${MIDDLE_DOT} ${range}`}
                        secondary={`${parentName} ${MIDDLE_DOT} ${dayCountLabel(count)}`}
                      />
                    </Link>
                    <button
                      type="button"
                      className={styles.metaRow}
                      aria-label={`Update status for ${childName}, ${range}`}
                      onClick={() => openSheet(entry.id)}
                    >
                      <StatusBadge
                        value={status.noteStatus}
                        label={noteBadgeLabel(status.noteStatus)}
                      />
                      <StatusBadge
                        value={status.submissionStatus}
                        label={submissionBadgeLabel(status.submissionStatus)}
                      />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      ) : null}

      <StatusSheet
        open={sheetEntry !== null}
        noteStatus={sheetStatus?.noteStatus ?? 'pending'}
        submissionStatus={sheetStatus?.submissionStatus ?? 'not_submitted'}
        onNoteChange={(value) => {
          if (sheetEntry) changeNote(sheetEntry, value);
        }}
        onSubmissionChange={(value) => {
          if (sheetEntry) changeSubmission(sheetEntry, value);
        }}
        error={edit.isError ? STATUS_UPDATE_FAILED : null}
        onClose={closeSheet}
      />
    </main>
  );
}
