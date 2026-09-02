import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import type { Child } from '../hooks/useChildren';
import type { Parent } from '../hooks/useParents';
import { entryInput } from '../schemas/entry';
import { Button } from './Button';
import { ChildChips } from './ChildChips';
import { ParentSegmented } from './ParentSegmented';
import styles from './EntryForm.module.css';

export interface EntryFormValues {
  childId: string;
  parentId: string;
  startDate: string;
  /** "" means "single day" — the caller/api mirrors it onto startDate. */
  endDate: string;
  comment: string;
}

export interface EntryFormProps {
  /** Active children only (D-08); an empty array shows the "add a child" state. */
  children: Child[];
  parents: Parent[];
  submitting: boolean;
  saveFailed: boolean;
  onSubmit: (values: EntryFormValues) => void;
  onCancel: () => void;
}

// UI-SPEC Copywriting Contract — verbatim.
const CHILD_REQUIRED = 'Choose a child.';
const PARENT_REQUIRED = 'Choose who stayed home.';
const START_REQUIRED = 'Add the first day.';
const SAVE_FAILED = "Couldn't save. Check your connection and try again.";
const END_HELPER = 'Leave empty for a single day.';
const DISCLAIMER =
  'Every day from the first to the last counts as one sick day — weekends and ' +
  "public holidays included. This may be stricter than your legal entitlement. " +
  "CareShift tracks days, it doesn't give legal or medical advice.";
const NO_CHILDREN = 'Add a child before you log a sick day.';

export function EntryForm({
  children,
  parents,
  submitting,
  saveFailed,
  onSubmit,
  onCancel,
}: EntryFormProps) {
  const [childId, setChildId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [comment, setComment] = useState('');
  const [childError, setChildError] = useState<string | null>(null);
  const [parentError, setParentError] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);

  const yearStart = `${todayYmd().slice(0, 4)}-01-01`;
  const yearEnd = `${todayYmd().slice(0, 4)}-12-31`;

  if (children.length === 0) {
    return (
      <div className={styles.emptyState}>
        <p className={styles.emptyBody}>{NO_CHILDREN}</p>
        <Link className={styles.link} to="/children">
          Go to Children
        </Link>
      </div>
    );
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedComment = comment.trim();
    const parsed = entryInput.safeParse({
      childId: childId ?? '',
      parentId: parentId ?? '',
      startDate,
      endDate: endDate.trim() === '' ? undefined : endDate.trim(),
      comment: trimmedComment === '' ? undefined : trimmedComment,
    });

    if (!parsed.success) {
      let nextChild: string | null = null;
      let nextParent: string | null = null;
      let nextStart: string | null = null;
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'childId') nextChild = CHILD_REQUIRED;
        if (issue.path[0] === 'parentId') nextParent = PARENT_REQUIRED;
        if (issue.path[0] === 'startDate') nextStart = START_REQUIRED;
      }
      setChildError(nextChild);
      setParentError(nextParent);
      setStartError(nextStart);
      return;
    }

    setChildError(null);
    setParentError(null);
    setStartError(null);
    onSubmit({
      childId: parsed.data.childId,
      parentId: parsed.data.parentId,
      startDate: parsed.data.startDate,
      endDate: parsed.data.endDate ?? '',
      comment: parsed.data.comment ?? '',
    });
  }

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <div className={styles.field}>
        <span className={styles.label}>Child</span>
        <ChildChips
          children={children}
          value={childId}
          disabled={submitting}
          onChange={(id) => {
            setChildId(id);
            setChildError(null);
          }}
        />
        {childError ? <p className={styles.error}>{childError}</p> : null}
      </div>

      <div className={styles.field}>
        <span className={styles.label}>Who stayed home</span>
        <ParentSegmented
          parents={parents}
          value={parentId}
          disabled={submitting}
          onChange={(id) => {
            setParentId(id);
            setParentError(null);
          }}
        />
        {parentError ? <p className={styles.error}>{parentError}</p> : null}
      </div>

      <div className={styles.dates}>
        <label className={styles.dateField}>
          <span className={styles.label}>First day</span>
          <input
            type="date"
            className={styles.dateInput}
            value={startDate}
            min={yearStart}
            max={yearEnd}
            disabled={submitting}
            onChange={(event) => {
              setStartDate(event.target.value);
              setStartError(null);
            }}
          />
        </label>
        <label className={styles.dateField}>
          <span className={styles.label}>Last day (optional)</span>
          <input
            type="date"
            className={styles.dateInput}
            value={endDate}
            min={startDate || yearStart}
            max={yearEnd}
            disabled={submitting}
            onChange={(event) => setEndDate(event.target.value)}
          />
          <span className={styles.helper}>{END_HELPER}</span>
        </label>
        {startError ? <p className={styles.error}>{startError}</p> : null}
      </div>

      <label className={styles.field}>
        <span className={styles.label}>Note (optional)</span>
        <textarea
          className={styles.textarea}
          rows={3}
          value={comment}
          disabled={submitting}
          onChange={(event) => setComment(event.target.value)}
        />
      </label>

      <p className={styles.disclaimer}>{DISCLAIMER}</p>

      {saveFailed ? (
        <p className={styles.saveError} role="status" aria-live="polite">
          {SAVE_FAILED}
        </p>
      ) : null}

      <div className={styles.actions}>
        <Button
          type="button"
          variant="secondary"
          fullWidth
          onClick={onCancel}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          fullWidth
          inFlight={submitting}
          inFlightLabel="Saving…"
        >
          Save sick day
        </Button>
      </div>
    </form>
  );
}
