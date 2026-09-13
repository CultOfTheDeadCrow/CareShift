import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { Dialog } from '../components/Dialog';
import { EntryForm } from '../components/EntryForm';
import type {
  EntryFormInitial,
  EntryFormMode,
  EntryFormPrefill,
  EntryFormValues,
} from '../components/EntryForm';
import { ErrorCard } from '../components/ErrorCard';
import { ChevronLeft } from '../components/icons';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildren } from '../hooks/useChildren';
import { useEntries, useEntryMutations } from '../hooks/useEntries';
import type { Entry } from '../hooks/useEntries';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useParents } from '../hooks/useParents';
import { useYearConfigs } from '../hooks/useYearConfigs';
import { isActive } from '../lib/childDisplay';
import { formatDateRange } from '../lib/entryDisplay';
import { findOverlap } from '../lib/entryOverlap';
import { OFFLINE_GATE_COPY } from '../lib/offlineCopy';
import { findOverLimit } from '../lib/quota/overLimit';
import { resolveYearConfig } from '../lib/quota/yearConfig';
import { getLastUsed, setLastUsed } from '../platform/prefs';
import type { EntryPatch } from '../schemas/entry';
import styles from './Log.module.css';

const LOAD_FAILED = "Couldn't load the form. Check your connection, then retry.";

// UI-SPEC Copywriting Contract — verbatim (quick-log landing confirmation, D-13).
const SAVED_NOTICE = 'Sick day saved. Adjust the dates, status or add a note below.';

// UI-SPEC Copywriting Contract — verbatim (delete confirm dialog, D-21).
const DELETE_TITLE = 'Delete this sick day?';
const DELETE_CONFIRM = 'Delete';
const DELETE_CANCEL = 'Keep';
const DELETE_FAILED =
  "Couldn't delete this episode. Check your connection and try again.";

// UI-SPEC Copywriting Contract — verbatim (overlap warning dialog, D-23 / LOG-09).
// The confirm is a PRIMARY button — proceeding is a normal, allowed action.
const OVERLAP_TITLE = 'This overlaps another sick day';
const OVERLAP_CONFIRM = 'Save anyway';
const OVERLAP_CANCEL = 'Go back';

// UI-SPEC Copywriting Contract — verbatim (over-limit warning dialog, D-11 /
// QUOTA-07). A second, single-purpose gate that runs after the overlap gate
// above (03-UI-SPEC sequencing, Open Question 3) — never combined into one
// dialog with two purposes. The confirm is a PRIMARY button, identical
// semantic to the overlap dialog: proceeding is a normal, allowed action.
const OVER_LIMIT_TITLE = 'This goes over a limit';
const OVER_LIMIT_CONFIRM = 'Save anyway';
const OVER_LIMIT_CANCEL = 'Go back';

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
  const location = useLocation();
  const [params] = useSearchParams();
  const editId = params.get('id');
  const mode: EntryFormMode = editId ? 'edit' : 'create';

  // The quick-log landing banner (D-13). The flag rides the replacing navigation
  // in `location.state` (RESEARCH A5); it is derived, not stored, so picking it
  // up needs no setState-in-effect — the quick-log save keeps this same <Log>
  // mounted and only changes the route search. It is dismissed on the next
  // interaction, mirroring the Phase 1 "Password updated" banner.
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const justSaved = Boolean(
    (location.state as { justSaved?: boolean } | null)?.justSaved,
  );
  const savedNotice = justSaved && !noticeDismissed && Boolean(editId);

  useEffect(() => {
    if (!savedNotice) return;
    const dismiss = () => setNoticeDismissed(true);
    window.addEventListener('pointerdown', dismiss, { once: true });
    window.addEventListener('keydown', dismiss, { once: true });
    return () => {
      window.removeEventListener('pointerdown', dismiss);
      window.removeEventListener('keydown', dismiss);
    };
  }, [savedNotice]);

  const children = useChildren();
  const parents = useParents();
  const entries = useEntries();
  const yearConfigs = useYearConfigs();
  const { add, edit, remove } = useEntryMutations();

  // The offline mutation gate (PWA-03) — the save control disables and shows
  // the shared helper line the moment connectivity drops; nothing else on
  // this screen is gated (a parent may still open the form and type offline).
  const online = useOnlineStatus();

  const [deleteOpen, setDeleteOpen] = useState(false);
  // The clashing episode held while the overlap warning is open, plus the form
  // values to replay if the parent chooses "Save anyway" (D-23 / D-25). The
  // over-limit gate (QUOTA-07 / D-11) reuses this same "values waiting to be
  // replayed" slot, since only one of the two dialogs is ever open at once.
  const [overlapHit, setOverlapHit] = useState<Entry | null>(null);
  const [overLimitHit, setOverLimitHit] = useState<ReturnType<typeof findOverLimit>>(null);
  const [pendingValues, setPendingValues] = useState<EntryFormValues | null>(null);

  const activeChildren = (children.data ?? []).filter(isActive);
  const parentList = parents.data ?? [];
  const entryList = entries.data ?? [];
  const editingEntry = editId
    ? entryList.find((entry) => entry.id === editId) ?? null
    : null;

  const loading =
    children.isPending ||
    parents.isPending ||
    yearConfigs.isPending ||
    (mode === 'edit' && entries.isPending && entries.data === undefined);

  const failed =
    (children.isError && children.data === undefined) ||
    (parents.isError && parents.data === undefined) ||
    (yearConfigs.isError && yearConfigs.data === undefined) ||
    (mode === 'edit' && entries.isError && entries.data === undefined) ||
    (mode === 'edit' &&
      !entries.isPending &&
      entries.data !== undefined &&
      editingEntry === null);

  const title = mode === 'edit' ? 'Edit sick day' : 'Log a sick day';
  const submitting = mode === 'edit' ? edit.isPending : add.isPending;
  const saveFailed = mode === 'edit' ? edit.isError : add.isError;

  function resetActiveMutation() {
    if (mode === 'edit') edit.reset();
    else add.reset();
  }

  function runMutation(values: EntryFormValues) {
    if (mode === 'edit') {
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
      return;
    }
    add.reset();
    add.mutate(
      {
        childId: values.childId,
        parentId: values.parentId,
        startDate: values.startDate,
        endDate: values.endDate === '' ? undefined : values.endDate,
        comment: values.comment === '' ? undefined : values.comment,
      },
      {
        onSuccess: (created) => {
          // Record the actual saved child + parent for the next quick-log, then
          // land on that episode's edit view (history entry replaced, so back
          // returns to the origin screen) with the saved-confirmation banner.
          setLastUsed(values.childId, values.parentId);
          navigate(`/log?id=${created.id}`, {
            replace: true,
            state: { justSaved: true },
          });
        },
      },
    );
  }

  // The second, over-limit gate (QUOTA-07 / D-11) — runs after the overlap
  // gate below, as its own separate check. Its candidate is the submitted
  // values folded against the already-loaded entries list; it resolves the
  // affected year's limits from the already-loaded year_configs list and
  // performs no fetch of its own (D-03). On a hit, it opens the second dialog
  // instead of mutating; otherwise it mutates directly.
  function runOverLimitGateThenMutate(values: EntryFormValues) {
    const limits = resolveYearConfig(
      yearConfigs.data ?? [],
      Number(values.startDate.slice(0, 4)),
    );
    const hit = findOverLimit(
      {
        id: editingEntry?.id,
        childId: values.childId,
        parentId: values.parentId,
        startDate: values.startDate,
        endDate: values.endDate,
      },
      entryList,
      limits,
    );
    if (hit) {
      resetActiveMutation();
      setPendingValues(values);
      setOverLimitHit(hit);
      return;
    }
    runMutation(values);
  }

  // The overlap check runs on both create and edit, after the form's schema
  // parse and date rules, before any mutation (D-25). Its only input is the
  // already-loaded entries list — no extra query. The overlap check runs
  // FIRST because it may send the user back to edit, which moots the
  // over-limit question (03-UI-SPEC sequencing, Open Question 3).
  function handleSubmit(values: EntryFormValues) {
    const hit = findOverlap(
      {
        id: editingEntry?.id,
        childId: values.childId,
        startDate: values.startDate,
        endDate: values.endDate,
      },
      entryList,
    );
    if (hit) {
      resetActiveMutation();
      setPendingValues(values);
      setOverlapHit(hit);
      return;
    }
    runOverLimitGateThenMutate(values);
  }

  function closeOverlap() {
    resetActiveMutation();
    setOverlapHit(null);
    setPendingValues(null);
  }

  // Re-enters the gate chain rather than mutating directly, so a candidate
  // that is both overlapping and over-limit shows the over-limit dialog after
  // the overlap dialog is confirmed (03-UI-SPEC sequencing).
  function confirmOverlap() {
    const values = pendingValues;
    resetActiveMutation();
    setOverlapHit(null);
    setPendingValues(null);
    if (values) runOverLimitGateThenMutate(values);
  }

  function closeOverLimit() {
    resetActiveMutation();
    setOverLimitHit(null);
    setPendingValues(null);
  }

  function confirmOverLimit() {
    const values = pendingValues;
    resetActiveMutation();
    setOverLimitHit(null);
    setPendingValues(null);
    if (values) runMutation(values);
  }

  const overlapBody = overlapHit
    ? `${parentList.find((p) => p.id === overlapHit.parentId)?.displayName ?? 'The other parent'} already logged ${
        (children.data ?? []).find((c) => c.id === overlapHit.childId)?.name ?? 'this child'
      } for ${formatDateRange(overlapHit.startDate, overlapHit.endDate)}. If this is the same illness, go back and edit that one instead of adding a new sick day.`
    : null;

  // The three body variants (03-UI-SPEC Copywriting Contract): per-child-only,
  // cap-only, and both. Every figure printed comes from the hit — nothing is
  // recomputed in the component (D-03). No copy here may frame a number as
  // legal advice or entitlement (must_haves.prohibitions).
  const overLimitBody = overLimitHit
    ? (() => {
        const parentName =
          parentList.find((p) => p.id === overLimitHit.parentId)?.displayName ?? 'This parent';
        const childName =
          (children.data ?? []).find((c) => c.id === overLimitHit.childId)?.name ?? 'this child';
        const { year, child, cap } = overLimitHit;
        if (child && cap) {
          return `This would put ${parentName} ${child.over} day(s) over ${childName}'s limit and ${cap.over} day(s) over the overall cap for ${year}. You can still save it.`;
        }
        if (child) {
          return `${parentName}'s days for ${childName} in ${year} would reach ${child.used} of ${child.limit} — ${child.over} day(s) over the limit you set. You can still save it.`;
        }
        if (cap) {
          return `${parentName}'s total days in ${year} would reach ${cap.used} of ${cap.limit} — ${cap.over} day(s) over the overall cap you set. You can still save it.`;
        }
        return null;
      })()
    : null;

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

  // Create-mode last-used prefill (LOG-10 / D-14). Each cached id is only used
  // when it is still valid — the child must still be in the ACTIVE list, the
  // parent must still be one of the two — otherwise it yields no pre-selection.
  const createPrefill: EntryFormPrefill | undefined =
    mode === 'create'
      ? (() => {
          const cached = getLastUsed();
          const childId =
            cached.childId &&
            activeChildren.some((child) => child.id === cached.childId)
              ? cached.childId
              : undefined;
          const parentId =
            cached.parentId &&
            parentList.some((parent) => parent.id === cached.parentId)
              ? cached.parentId
              : undefined;
          return { childId, parentId };
        })()
      : undefined;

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
            yearConfigs.refetch();
          }}
        >
          {LOAD_FAILED}
        </ErrorCard>
      ) : (
        <>
          {savedNotice ? (
            <p className={styles.savedNotice} role="status">
              {SAVED_NOTICE}
            </p>
          ) : null}
          <EntryForm
            key={editId ?? 'create'}
            mode={mode}
            initial={editInitial}
            prefill={createPrefill}
            children={mode === 'edit' ? children.data ?? [] : activeChildren}
            parents={parentList}
            submitting={submitting}
            saveFailed={saveFailed}
            offlineNotice={online ? undefined : OFFLINE_GATE_COPY}
            onSubmit={handleSubmit}
            onCancel={() => navigate(-1)}
            onDelete={mode === 'edit' ? openDelete : undefined}
          />
        </>
      )}

      <Dialog
        open={deleteOpen}
        title={DELETE_TITLE}
        confirmLabel={DELETE_CONFIRM}
        cancelLabel={DELETE_CANCEL}
        confirmVariant="destructive"
        confirmInFlight={remove.isPending}
        confirmDisabled={!online}
        onConfirm={confirmDelete}
        onCancel={closeDelete}
      >
        {editingEntry
          ? `This permanently removes ${deleteChildName}'s sick day for ${formatDateRange(
              editingEntry.startDate,
              editingEntry.endDate,
            )}. You can't undo this.`
          : null}
        {!online ? (
          <p className={styles.offlineNotice}>{OFFLINE_GATE_COPY}</p>
        ) : remove.isError ? (
          <span className={styles.dialogError}>{DELETE_FAILED}</span>
        ) : null}
      </Dialog>

      <Dialog
        open={overlapHit !== null}
        title={OVERLAP_TITLE}
        confirmLabel={OVERLAP_CONFIRM}
        cancelLabel={OVERLAP_CANCEL}
        confirmDisabled={!online}
        onConfirm={confirmOverlap}
        onCancel={closeOverlap}
      >
        {overlapBody}
        {!online ? <p className={styles.offlineNotice}>{OFFLINE_GATE_COPY}</p> : null}
      </Dialog>

      <Dialog
        open={overLimitHit !== null}
        title={OVER_LIMIT_TITLE}
        confirmLabel={OVER_LIMIT_CONFIRM}
        cancelLabel={OVER_LIMIT_CANCEL}
        confirmDisabled={!online}
        onConfirm={confirmOverLimit}
        onCancel={closeOverLimit}
      >
        {overLimitBody}
        {!online ? <p className={styles.offlineNotice}>{OFFLINE_GATE_COPY}</p> : null}
      </Dialog>
    </main>
  );
}
