import { useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';

import { childInput } from '../schemas/child';
import { Button } from './Button';
import { Input } from './Input';
import styles from './ChildForm.module.css';

export interface ChildFormValues {
  name: string;
  birthDate: string | null;
}

export interface ChildFormProps {
  mode: 'add' | 'edit';
  initial?: ChildFormValues;
  /** A save is outstanding — the submit button shows its in-flight label. */
  submitting: boolean;
  /** The last save attempt failed — show the inline save-failure message. */
  saveFailed: boolean;
  /** The offline mutation gate's helper copy (PWA-03), passed by the route —
   *  this component owns no connectivity check of its own. Rendered in the
   *  SAME slot as the save-failure message, mutually exclusive with it, and
   *  disables the save control without changing its label. */
  offlineNotice?: ReactNode;
  onSubmit: (values: ChildFormValues) => void;
  onCancel: () => void;
}

// UI-SPEC Copywriting Contract — the two validation messages, verbatim.
const NAME_REQUIRED = 'Enter a name.';
const DATE_INVALID = 'Enter a real date in YYYY-MM-DD format.';
const SAVE_FAILED = "Couldn't save. Check your connection and try again.";

export function ChildForm({
  mode,
  initial,
  submitting,
  saveFailed,
  offlineNotice,
  onSubmit,
  onCancel,
}: ChildFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [birthDate, setBirthDate] = useState(initial?.birthDate ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [birthDateError, setBirthDateError] = useState<string | null>(null);

  const helperId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const trimmedBirth = birthDate.trim();
    const parsed = childInput.safeParse({
      name,
      birthDate: trimmedBirth === '' ? null : trimmedBirth,
    });

    if (!parsed.success) {
      let nextName: string | null = null;
      let nextBirth: string | null = null;
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'name') nextName = NAME_REQUIRED;
        if (issue.path[0] === 'birthDate') nextBirth = DATE_INVALID;
      }
      setNameError(nextName);
      setBirthDateError(nextBirth);
      return;
    }

    setNameError(null);
    setBirthDateError(null);
    onSubmit({ name: parsed.data.name, birthDate: parsed.data.birthDate });
  }

  const submitLabel = mode === 'add' ? 'Add child' : 'Save changes';
  const inFlightLabel = mode === 'add' ? 'Adding…' : 'Saving…';

  return (
    <form className={styles.form} onSubmit={handleSubmit} noValidate>
      <Input
        label="Name"
        name="name"
        required
        autoFocus
        value={name}
        disabled={submitting}
        error={nameError ?? undefined}
        onChange={(event) => setName(event.target.value)}
      />

      <div className={styles.birthField}>
        <Input
          label="Birthdate (optional)"
          name="birthDate"
          inputMode="numeric"
          placeholder="YYYY-MM-DD"
          aria-describedby={helperId}
          value={birthDate}
          disabled={submitting}
          helper="Format: YYYY-MM-DD, e.g. 2019-04-25."
          error={birthDateError ?? undefined}
          onChange={(event) => setBirthDate(event.target.value)}
        />
        {birthDate.trim() !== '' ? (
          <button
            type="button"
            className={styles.clear}
            disabled={submitting}
            onClick={() => {
              setBirthDate('');
              setBirthDateError(null);
            }}
          >
            Clear
          </button>
        ) : null}
      </div>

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
        <Button type="button" variant="secondary" fullWidth onClick={onCancel} disabled={submitting}>
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          fullWidth
          disabled={Boolean(offlineNotice)}
          inFlight={submitting}
          inFlightLabel={inFlightLabel}
        >
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
