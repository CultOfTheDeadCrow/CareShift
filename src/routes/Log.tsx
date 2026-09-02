import { useNavigate } from 'react-router-dom';

import { ChevronLeft } from '../components/icons';
import { EntryForm } from '../components/EntryForm';
import type { EntryFormValues } from '../components/EntryForm';
import { ErrorCard } from '../components/ErrorCard';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildren } from '../hooks/useChildren';
import { useEntryMutations } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { isActive } from '../lib/childDisplay';
import styles from './Log.module.css';

const LOAD_FAILED = "Couldn't load the form. Check your connection, then retry.";

/**
 * The full-screen create-a-sick-day route (D-07). Owns the `add` mutation; on a
 * successful save it lands on History. Edit mode, the date-validation rules and
 * the overlap dialog are plan 02-02.
 */
export function Log() {
  const navigate = useNavigate();
  const children = useChildren();
  const parents = useParents();
  const { add } = useEntryMutations();

  const loading = children.isPending || parents.isPending;
  const failed =
    (children.isError && children.data === undefined) ||
    (parents.isError && parents.data === undefined);

  function handleSubmit(values: EntryFormValues) {
    add.reset();
    add.mutate(
      {
        childId: values.childId,
        parentId: values.parentId,
        startDate: values.startDate,
        endDate: values.endDate === '' ? undefined : values.endDate,
        comment: values.comment === '' ? undefined : values.comment,
      },
      { onSuccess: () => navigate('/history') },
    );
  }

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <button
          type="button"
          className={styles.back}
          aria-label="Go back"
          onClick={() => navigate(-1)}
        >
          <ChevronLeft />
        </button>
        <h1 className={styles.title}>Log a sick day</h1>
      </header>

      {loading ? (
        <div className={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : failed ? (
        <ErrorCard
          onRetry={() => {
            children.refetch();
            parents.refetch();
          }}
        >
          {LOAD_FAILED}
        </ErrorCard>
      ) : (
        <EntryForm
          children={(children.data ?? []).filter(isActive)}
          parents={parents.data ?? []}
          submitting={add.isPending}
          saveFailed={add.isError}
          onSubmit={handleSubmit}
          onCancel={() => navigate(-1)}
        />
      )}
    </main>
  );
}
