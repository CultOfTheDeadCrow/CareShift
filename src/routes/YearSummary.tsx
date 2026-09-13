import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { Toast } from '../components/Toast';
import { useChildren } from '../hooks/useChildren';
import { useEntries } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { buildYearSummary, yearSummaryText } from '../lib/yearSummary';
import styles from './YearSummary.module.css';

// UI-SPEC Copywriting Contract — verbatim.
const COULD_NOT_LOAD = "Couldn't load your data. Check your connection, then retry.";
const EMPTY_BODY = 'Nothing was logged for this year yet.';
const COPIED_TOAST = 'Copied — paste into Mail or Notes.';

function title(year: string): string {
  return `Year summary — ${year}`;
}

function emptyHeading(year: string): string {
  return `No episodes in ${year}`;
}

/**
 * The print-styled year-summary export screen (EXP-01/EXP-02), reached only
 * from Settings' "Year summary" section. Reads already-loaded/cache-hydrated
 * data — no loading skeleton (04-UI-SPEC dismisses that state for this
 * surface); the only genuinely empty case is the load-failure branch below.
 * `Print / Save as PDF` calls `window.print()` and nothing else. `Share`
 * builds the plain-text rendering once, then tries `navigator.share()`,
 * falling back to `navigator.clipboard.writeText()` when Web Share is
 * unavailable — a cancelled native share sheet (`AbortError`) is a non-event.
 */
export function YearSummary() {
  const [params] = useSearchParams();
  const year = /^\d{4}$/.test(params.get('year') ?? '')
    ? (params.get('year') as string)
    : todayYmd().slice(0, 4);

  const entries = useEntries();
  const children = useChildren();
  const parents = useParents();

  const [toastVisible, setToastVisible] = useState(false);

  const failed =
    (entries.isError && entries.data === undefined) ||
    (children.isError && children.data === undefined) ||
    (parents.isError && parents.data === undefined);

  function retryAll() {
    entries.refetch();
    children.refetch();
    parents.refetch();
  }

  const parentList = parents.data ?? [];
  const parentNameOf = (parentId: string) =>
    parentList.find((p) => p.id === parentId)?.displayName ?? parentId;

  const groups = buildYearSummary(entries.data ?? [], children.data ?? [], parentNameOf, year);

  async function handleShare() {
    const text = yearSummaryText(groups, year);
    if ('share' in navigator) {
      try {
        await navigator.share({ text });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fall through to the clipboard path for any other failure.
      }
    }
    await navigator.clipboard.writeText(text);
    setToastVisible(true);
  }

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>{title(year)}</h1>

      {failed ? (
        <ErrorCard onRetry={retryAll}>{COULD_NOT_LOAD}</ErrorCard>
      ) : groups.length === 0 ? (
        <div className={styles.empty}>
          <h2 className={styles.emptyHeading}>{emptyHeading(year)}</h2>
          <p className={styles.emptyBody}>{EMPTY_BODY}</p>
        </div>
      ) : (
        <>
          <div className={styles.actions}>
            <Button variant="secondary" onClick={handleShare}>
              Share
            </Button>
            <Button variant="primary" onClick={() => window.print()}>
              Print / Save as PDF
            </Button>
          </div>

          {groups.map((group) => (
            <section key={group.childId} className={styles.childSection}>
              <h2 className={styles.childName}>{group.childName}</h2>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">Dates</th>
                    <th scope="col">Days</th>
                    <th scope="col">Parent</th>
                    <th scope="col">Doctor&apos;s note</th>
                    <th scope="col">Submission</th>
                  </tr>
                </thead>
                <tbody>
                  {group.rows.map((row) => (
                    <tr key={row.entryId}>
                      <td>{row.dateRange}</td>
                      <td className={styles.daysCell}>{row.days}</td>
                      <td>{row.parentName}</td>
                      <td>{row.noteLabel}</td>
                      <td>{row.submissionLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className={styles.total}>{`Total: ${group.totalDays} day(s)`}</p>
            </section>
          ))}
        </>
      )}

      {toastVisible ? (
        <Toast message={COPIED_TOAST} onDismiss={() => setToastVisible(false)} />
      ) : null}
    </main>
  );
}
