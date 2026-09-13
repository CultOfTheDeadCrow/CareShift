import { useState } from 'react';

import { ArchivedSection } from '../components/ArchivedSection';
import { Button } from '../components/Button';
import { ChildForm } from '../components/ChildForm';
import type { ChildFormValues } from '../components/ChildForm';
import { Dialog } from '../components/Dialog';
import { ErrorCard } from '../components/ErrorCard';
import { Archive } from '../components/icons';
import { ListRow } from '../components/ListRow';
import { SkeletonRow } from '../components/SkeletonRow';
import { useChildMutations, useChildren } from '../hooks/useChildren';
import type { Child } from '../hooks/useChildren';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { bornLine, isActive } from '../lib/childDisplay';
import { childrenView } from '../lib/childrenViewState';
import { OFFLINE_GATE_COPY } from '../lib/offlineCopy';
import styles from './Children.module.css';

const LOAD_FAILED = "Couldn't load your children. Check your connection, then retry.";
const SAVE_FAILED = "Couldn't save. Check your connection and try again.";
const EMPTY_HEADING = 'No children yet';
const EMPTY_BODY =
  'Add the children you want to track sick days for. You can add a birthdate now or later.';

type FormState = { kind: 'add' } | { kind: 'edit'; child: Child } | null;

export function Children() {
  const { data, isPending, isError, refetch } = useChildren();
  const { add, edit, archive, restore } = useChildMutations();

  // The offline mutation gate (PWA-03) — the add/edit form's own submit
  // control and the archive dialog's confirm both gate on this; opening the
  // form or the archive dialog is pure navigation and stays enabled.
  const online = useOnlineStatus();

  const [form, setForm] = useState<FormState>(null);
  const [archiveTarget, setArchiveTarget] = useState<Child | null>(null);
  // Latches once the household archives someone this session, so the Archived
  // section stays visible even after the last archived child is restored
  // (UI-SPEC). On a fresh load with archived children present, the
  // `archived.length > 0` check below covers visibility on its own.
  const [archivedThisSession, setArchivedThisSession] = useState(false);

  const view = childrenView({ isPending, isError, hasData: data !== undefined });

  const children = data ?? [];
  const active = children.filter(isActive);
  const archived = children.filter((child) => !isActive(child));

  // WR-03: mutation error flags live on the persistent React Query mutation
  // objects, so a failure survives a form re-open or a switch to another child.
  // Every form open/close/cancel and every target switch clears the relevant
  // flag first, so a fresh interaction always starts from a clean error state.
  function openForm(next: FormState) {
    add.reset();
    edit.reset();
    setForm(next);
  }

  function openArchiveDialog(child: Child) {
    archive.reset();
    setArchiveTarget(child);
  }

  function closeArchiveDialog() {
    archive.reset();
    setArchiveTarget(null);
  }

  function handleRestore(id: string) {
    restore.reset();
    restore.mutate(id);
  }

  function handleSubmit(values: ChildFormValues) {
    if (form?.kind === 'add') {
      add.mutate(values, { onSuccess: () => openForm(null) });
    } else if (form?.kind === 'edit') {
      edit.mutate(
        { id: form.child.id, patch: values },
        { onSuccess: () => openForm(null) },
      );
    }
  }

  function confirmArchive() {
    if (!archiveTarget) return;
    archive.mutate(archiveTarget.id, {
      onSuccess: () => {
        setArchivedThisSession(true);
        setArchiveTarget(null);
      },
    });
  }

  const activeMutation = form?.kind === 'edit' ? edit : add;
  const showArchived = archivedThisSession || archived.length > 0;
  const ready = view.status === 'ready';

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <h1 className={styles.title}>Children</h1>
        {ready && !form && active.length > 0 ? (
          <Button variant="primary" onClick={() => openForm({ kind: 'add' })}>
            Add child
          </Button>
        ) : null}
      </header>

      {view.status === 'loading' ? (
        <div className={styles.list}>
          <SkeletonRow />
          <SkeletonRow />
          <SkeletonRow />
        </div>
      ) : null}

      {view.status === 'error' ? (
        <ErrorCard onRetry={() => refetch()}>{LOAD_FAILED}</ErrorCard>
      ) : null}

      {ready ? (
        <>
          {view.refetchFailed ? (
            <ErrorCard onRetry={() => refetch()}>{LOAD_FAILED}</ErrorCard>
          ) : null}

          {form ? (
            <ChildForm
              key={form.kind === 'edit' ? form.child.id : 'add'}
              mode={form.kind}
              initial={
                form.kind === 'edit'
                  ? { name: form.child.name, birthDate: form.child.birthDate }
                  : undefined
              }
              submitting={activeMutation.isPending}
              saveFailed={activeMutation.isError}
              offlineNotice={online ? undefined : OFFLINE_GATE_COPY}
              onSubmit={handleSubmit}
              onCancel={() => openForm(null)}
            />
          ) : null}

          {active.length === 0 && !form ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyHeading}>{EMPTY_HEADING}</h2>
              <p className={styles.emptyBody}>{EMPTY_BODY}</p>
              <Button variant="primary" fullWidth onClick={() => openForm({ kind: 'add' })}>
                Add child
              </Button>
            </div>
          ) : null}

          {active.length > 0 ? (
            <ul className={styles.list}>
              {active.map((child) => (
                <li key={child.id}>
                  <ListRow
                    primary={child.name}
                    secondary={bornLine(child.birthDate) ?? undefined}
                    trailing={
                      <>
                        <button
                          type="button"
                          className={styles.editLink}
                          onClick={() => openForm({ kind: 'edit', child })}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className={styles.archiveButton}
                          aria-label={`Archive ${child.name}`}
                          onClick={() => openArchiveDialog(child)}
                        >
                          <Archive />
                        </button>
                      </>
                    }
                  />
                </li>
              ))}
            </ul>
          ) : null}

          {showArchived ? (
            <ArchivedSection
              archived={archived}
              onRestore={handleRestore}
              restoringId={restore.isPending ? (restore.variables ?? null) : null}
              restoreFailed={restore.isError}
              online={online}
            />
          ) : null}
        </>
      ) : null}

      <Dialog
        open={archiveTarget !== null}
        title={archiveTarget ? `Archive ${archiveTarget.name}?` : ''}
        confirmLabel="Archive"
        cancelLabel={archiveTarget ? `Keep ${archiveTarget.name}` : 'Keep'}
        confirmVariant="destructive"
        confirmInFlight={archive.isPending}
        confirmDisabled={!online}
        onConfirm={confirmArchive}
        onCancel={closeArchiveDialog}
      >
        Their sick-day history stays saved. You can restore them anytime from the
        Archived list.
        {!online ? (
          <p className={styles.offlineNotice}>{OFFLINE_GATE_COPY}</p>
        ) : archive.isError ? (
          <span className={styles.dialogError}>{SAVE_FAILED}</span>
        ) : null}
      </Dialog>
    </main>
  );
}
