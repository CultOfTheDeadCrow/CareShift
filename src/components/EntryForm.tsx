import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { todayYmd } from '../api/dates';
import type { NoteStatus, SubmissionStatus } from '../hooks/useEntries';
import type { Child } from '../hooks/useChildren';
import type { Parent } from '../hooks/useParents';
import { validateEntryDates } from '../lib/entryDates';
import type { EntryDateError } from '../lib/entryDates';
import { entryInput } from '../schemas/entry';
import { Button } from './Button';
import { ChildChips } from './ChildChips';
import { ParentSegmented } from './ParentSegmented';
import { StatusFields } from './StatusFields';
import styles from './EntryForm.module.css';

export type EntryFormMode = 'create' | 'edit';

export interface EntryFormValues {
  childId: string;
  parentId: string;
  startDate: string;
  /** Always a concrete "YYYY-MM-DD" — an empty last-day field is mirrored onto
   *  the start before the value leaves the form (LOG-02 / D-09). */
  endDate: string;
  comment: string;
  /** Present only in edit mode (the create form does not collect status — D-11). */
  noteStatus?: NoteStatus;
  submissionStatus?: SubmissionStatus;
}

export interface EntryFormInitial {
  childId: string;
  parentId: string;
  startDate: string;
  endDate: string;
  comment: string;
  noteStatus: NoteStatus;
  submissionStatus: SubmissionStatus;
}

/** Create-mode pre-selection from the per-device last-used cache (LOG-10 / D-14).
 *  Each id is only passed in when it is still valid (active child / real parent);
 *  the parent still sees and can change every pre-selected control before saving,
 *  and the form is fully usable with nothing supplied. */
export interface EntryFormPrefill {
  childId?: string;
  parentId?: string;
}

export interface EntryFormProps {
  /** `'create'` (default) or `'edit'`. Edit mode does not enforce the
   *  current-year bound, so a past-year episode stays editable (D-10). */
  mode?: EntryFormMode;
  /** Pre-fill for edit mode — every stored field (D-19: the edit form is the
   *  detail view). */
  initial?: EntryFormInitial;
  /** Create-mode only — last-used child / parent pre-selection (D-14). Ignored
   *  when `initial` is present. */
  prefill?: EntryFormPrefill;
  /** Active children only (D-08); an empty array shows the "add a child" state. */
  children: Child[];
  parents: Parent[];
  submitting: boolean;
  saveFailed: boolean;
  /** The offline mutation gate's helper copy (PWA-03), passed by the route —
   *  this component owns no connectivity check of its own. Rendered in the
   *  SAME slot as the save-failure message, mutually exclusive with it, and
   *  disables the save control without changing its label (unlike
   *  `submitting`, which shows "Saving…"). Every other field stays enabled;
   *  a parent may still open the form and type while offline. */
  offlineNotice?: ReactNode;
  onSubmit: (values: EntryFormValues) => void;
  onCancel: () => void;
  /** Edit mode only — opens the delete confirm dialog (owned by the route). */
  onDelete?: () => void;
}

// UI-SPEC Copywriting Contract — verbatim.
const CHILD_REQUIRED = 'Choose a child.';
const PARENT_REQUIRED = 'Choose who stayed home.';
const START_REQUIRED = 'Add the first day.';
const SAVE_FAILED = "Couldn't save. Check your connection and try again.";
const END_HELPER = 'Leave empty for a single day.';
const CROSS_YEAR =
  "A sick day can't run across two calendar years. Log one ending 31 December " +
  'and a new one starting 1 January.';
const END_BEFORE_START = "The last day can't be before the first day.";
const DISCLAIMER =
  'Every day from the first to the last counts as one sick day — weekends and ' +
  "public holidays included. This may be stricter than your legal entitlement. " +
  "CareShift tracks days, it doesn't give legal or medical advice.";
const NO_CHILDREN = 'Add a child before you log a sick day.';

function outsideCurrentYear(year: string): string {
  return `New sick days must fall within ${year}. To change an older one, open it from History.`;
}

function dateErrorMessage(error: EntryDateError): string {
  switch (error.code) {
    case 'end_before_start':
      return END_BEFORE_START;
    case 'cross_year':
      return CROSS_YEAR;
    case 'outside_current_year':
      return outsideCurrentYear(error.year);
  }
}

export function EntryForm({
  mode = 'create',
  initial,
  prefill,
  children,
  parents,
  submitting,
  saveFailed,
  offlineNotice,
  onSubmit,
  onCancel,
  onDelete,
}: EntryFormProps) {
  const [childId, setChildId] = useState<string | null>(
    initial?.childId ?? prefill?.childId ?? null,
  );
  const [parentId, setParentId] = useState<string | null>(
    initial?.parentId ?? prefill?.parentId ?? null,
  );
  // Create mode defaults the first day to today as a single day (LOG-10 / D-13);
  // edit mode pre-fills the stored value.
  const [startDate, setStartDate] = useState(
    initial?.startDate ?? (mode === 'create' ? todayYmd() : ''),
  );
  const [endDate, setEndDate] = useState(initial?.endDate ?? '');
  const [comment, setComment] = useState(initial?.comment ?? '');
  const [noteStatus, setNoteStatus] = useState<NoteStatus>(
    initial?.noteStatus ?? 'pending',
  );
  const [submissionStatus, setSubmissionStatus] = useState<SubmissionStatus>(
    initial?.submissionStatus ?? 'not_submitted',
  );
  const [childError, setChildError] = useState<string | null>(null);
  const [parentError, setParentError] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);

  const dateErrorId = useId();

  // Create mode bounds both native pickers to the current calendar year (D-10).
  // Edit mode of a past-year episode uses that episode's own year so it stays
  // reachable. The min/max attribute is advisory on some mobile browsers —
  // validateEntryDates below is the real gate.
  const boundYear =
    mode === 'edit' && initial ? initial.startDate.slice(0, 4) : todayYmd().slice(0, 4);
  const yearStart = `${boundYear}-01-01`;
  const yearEnd = `${boundYear}-12-31`;

  if (mode === 'create' && children.length === 0) {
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

    // Mirror an empty last-day field onto the start BEFORE both the schema parse
    // and the date rules — this is the single-day path (LOG-02 / D-09) and it is
    // what keeps a lone 31 December from ever tripping the year rules.
    const trimmedStart = startDate.trim();
    const trimmedEnd = endDate.trim();
    const effectiveEnd = trimmedEnd === '' ? trimmedStart : trimmedEnd;

    const trimmedComment = comment.trim();
    const parsed = entryInput.safeParse({
      childId: childId ?? '',
      parentId: parentId ?? '',
      startDate: trimmedStart,
      endDate: effectiveEnd === '' ? undefined : effectiveEnd,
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
      setDateError(null);
      return;
    }

    const resolvedEnd = parsed.data.endDate ?? parsed.data.startDate;
    const invalid = validateEntryDates(parsed.data.startDate, resolvedEnd, {
      enforceCurrentYear: mode === 'create',
    });
    if (invalid) {
      setChildError(null);
      setParentError(null);
      setStartError(null);
      setDateError(dateErrorMessage(invalid));
      return;
    }

    setChildError(null);
    setParentError(null);
    setStartError(null);
    setDateError(null);
    onSubmit({
      childId: parsed.data.childId,
      parentId: parsed.data.parentId,
      startDate: parsed.data.startDate,
      endDate: resolvedEnd,
      comment: parsed.data.comment ?? '',
      ...(mode === 'edit' ? { noteStatus, submissionStatus } : {}),
    });
  }

  const submitLabel = mode === 'edit' ? 'Save changes' : 'Save sick day';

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
            aria-describedby={dateError ? dateErrorId : undefined}
            onChange={(event) => {
              setStartDate(event.target.value);
              setStartError(null);
              setDateError(null);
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
            aria-describedby={dateError ? dateErrorId : undefined}
            onChange={(event) => {
              setEndDate(event.target.value);
              setDateError(null);
            }}
          />
          <span className={styles.helper}>{END_HELPER}</span>
        </label>
        {startError ? <p className={styles.error}>{startError}</p> : null}
        {dateError ? (
          <p className={styles.error} id={dateErrorId}>
            {dateError}
          </p>
        ) : null}
      </div>

      {mode === 'edit' ? (
        <StatusFields
          noteStatus={noteStatus}
          submissionStatus={submissionStatus}
          disabled={submitting}
          onNoteChange={setNoteStatus}
          onSubmissionChange={setSubmissionStatus}
        />
      ) : null}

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

      {offlineNotice ? (
        <p className={styles.offlineNotice} role="status">
          {offlineNotice}
        </p>
      ) : saveFailed ? (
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
          disabled={Boolean(offlineNotice)}
          inFlight={submitting}
          inFlightLabel="Saving…"
        >
          {submitLabel}
        </Button>
      </div>

      {mode === 'edit' && onDelete ? (
        <div className={styles.deleteSection}>
          <Button
            type="button"
            variant="destructive"
            fullWidth
            onClick={onDelete}
            disabled={submitting}
          >
            Delete episode
          </Button>
        </div>
      ) : null}
    </form>
  );
}
