import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

import { Dialog } from '../components/Dialog';
import { EntryForm } from '../components/EntryForm';
import type {
  EntryFormInitial,
  EntryFormMode,
  EntryFormValues,
} from '../components/EntryForm';
import { ErrorCard } from '../components/ErrorCard';
import { ChevronLeft } from '../components/icons';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildren } from '../hooks/useChildren';
import { useEntries, useEntryMutations } from '../hooks/useEntries';
import type { Entry } from '../hooks/useEntries';
import { useParents } from '../hooks/useParents';
import { isActive } from '../lib/childDisplay';
import { formatDateRange } from '../lib/entryDisplay';
import type { EntryPatch } from '../schemas/entry';
import styles from './Log.module.css';

const LOAD_FAILED = "Couldn't load the form. Check your connection, then retry.";

// UI-SPEC Copywriting Contract — verbatim (delete confirm dialog, D-21).
const DELETE_TITLE = 'Delete this sick day?';
const DELETE_CONFIRM = 'Delete';
const DELETE_CANCEL = 'Keep';
const DELETE_FAILED =
  "Couldn't delete this episode. Check your connection and try again.";

/** The partial patch for an edit — only the keys whose value actually changed
 *  (LOG-06, D-19). An unchanged field is never sent. */
function buildPatch(values: EntryFormValues, entry: Entry): EntryPatch {
  const patch: EntryPatch = {};
  if (values.childId !== entry.childId) patch.childId = values.childId;
  if (values.parentId !== entry.parentId) patch.parentId = values.parentId;
  if (values.startDate !== entry.startDate) patch.startDate = values.startDate;
  if (values.endDate !== entry.endDate) patch.endDate = values.endDate;
  if (values.noteStatus && values.noteStatus !== entry.noteStatus) {
    patch.noteStatus = values.noteStatus;
  }
  if (
    values.submissionStatus &&
    values.submissionStatus !== entry.submissionStatus
  ) {
    patch.submissionStatus = values.submissionStatus;
  }
  if (values.comment !== (entry.comment ?? '')) patch.comment = values.comment;
  return patch;
}

/**
 * The full-screen sick-day route (D-07). Create mode (`/log`) owns the `add`
 * mutation; edit mode (`/log?id=<id>`) is also the episode detail view (D-19) —
 * it pre-fills every stored field, exposes both paperwork statuses, and offers a
 * permanent delete behind a confirm dialog (LOG-07 / D-22). On a successful save
 * or delete it lands on History.
 */
export function Log() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const editId = params.get('id');
  const mode: EntryFormMode = editId ? 'edit' : 'create';

  const children = useChildren();
  const parents = useParents();
  const entries = useEntries();
  const { add, edit, remove } = useEntryMutations();

  const [deleteOpen, setDeleteOpen] = useState(false);

  const activeChildren = (children.data ?? []).filter(isActive);
  const parentList = parents.data ?? [];
  const entryList = entries.data ?? [];
  const editingEntry = editId
    ? entryList.find((entry) => entry.id === editId) ?? null
    : null;

  const loading =
    children.isPending ||
    parents.isPending ||
    (mode === 'edit' && entries.isPending && entries.data === undefined);

  const failed =
    (children.isError && children.data === undefined) ||
    (parents.isError && parents.data === undefined) ||
    (mode === 'edit' && entries.isError && entries.data === undefined) ||
    (mode === 'edit' &&
      !entries.isPending &&
      entries.data !== undefined &&
      editingEntry === null);

  const title = mode === 'edit' ? 'Edit sick day' : 'Log a sick day';
  const submitting = mode === 'edit' ? edit.isPending : add.isPending;
  const saveFailed = mode === 'edit' ? edit.isError : add.isError;

  function submitCreate(values: EntryFormValues) {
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

  function submitEdit(values: EntryFormValues) {
    if (!editingEntry) return;
    edit.reset();
    const patch = buildPatch(values, editingEntry);
    if (Object.keys(patch).length === 0) {
      navigate('/history');
      return;
    }
    edit.mutate(
      { id: editingEntry.id, patch },
      { onSuccess: () => navigate('/history') },
    );
  }

  function handleSubmit(values: EntryFormValues) {
    if (mode === 'edit') submitEdit(values);
    else submitCreate(values);
  }

  function openDelete() {
    remove.reset();
    setDeleteOpen(true);
  }

  function closeDelete() {
    remove.reset();
    setDeleteOpen(false);
  }

  function confirmDelete() {
    if (!editingEntry) return;
    remove.mutate(editingEntry.id, { onSuccess: () => navigate('/history') });
  }

  const editInitial: EntryFormInitial | undefined = editingEntry
    ? {
        childId: editingEntry.childId,
        parentId: editingEntry.parentId,
        startDate: editingEntry.startDate,
        endDate: editingEntry.endDate,
        comment: editingEntry.comment ?? '',
        noteStatus: editingEntry.noteStatus,
        submissionStatus: editingEntry.submissionStatus,
      }
    : undefined;

  const deleteChildName =
    (children.data ?? []).find((child) => child.id === editingEntry?.childId)
      ?.name ?? 'this child';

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
        <h1 className={styles.title}>{title}</h1>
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
            entries.refetch();
          }}
        >
          {LOAD_FAILED}
        </ErrorCard>
      ) : (
        <EntryForm
          mode={mode}
          initial={editInitial}
          children={mode === 'edit' ? children.data ?? [] : activeChildren}
          parents={parentList}
          submitting={submitting}
          saveFailed={saveFailed}
          onSubmit={handleSubmit}
          onCancel={() => navigate(-1)}
          onDelete={mode === 'edit' ? openDelete : undefined}
        />
      )}

      <Dialog
        open={deleteOpen}
        title={DELETE_TITLE}
        confirmLabel={DELETE_CONFIRM}
        cancelLabel={DELETE_CANCEL}
        confirmVariant="destructive"
        confirmInFlight={remove.isPending}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      >
        {editingEntry
          ? `This permanently removes ${deleteChildName}'s sick day for ${formatDateRange(
              editingEntry.startDate,
              editingEntry.endDate,
            )}. You can't undo this.`
          : null}
        {remove.isError ? (
          <span className={styles.dialogError}>{DELETE_FAILED}</span>
        ) : null}
      </Dialog>
    </main>
  );
}
