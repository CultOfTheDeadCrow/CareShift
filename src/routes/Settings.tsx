import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { logout } from '../api/auth';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { Input } from '../components/Input';
import { YearSwitcher } from '../components/YearSwitcher';
import { useEntries } from '../hooks/useEntries';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useParentMutations, useParents } from '../hooks/useParents';
import { sessionQueryKey } from '../hooks/useSession';
import { useYearConfigMutations, useYearConfigs } from '../hooks/useYearConfigs';
import { todayYmd } from '../api/dates';
import { OFFLINE_GATE_COPY } from '../lib/offlineCopy';
import { overviewYearOptions } from '../lib/quota/yearOptions';
import { resolveYearConfig } from '../lib/quota/yearConfig';
import { canInstall, promptInstall, subscribeInstallAvailability } from '../platform/installPrompt';
import { isIosSafari, isStandalone } from '../platform/ios';
import { parentNameInput } from '../schemas/parent';
import { yearConfigInput, LIMIT_MAX, LIMIT_MIN } from '../schemas/yearConfig';
import styles from './Settings.module.css';

// UI-SPEC Copywriting Contract — verbatim.
const LIMIT_HELPER = 'Days each parent can take per child, per year.';
const CAP_HELPER = 'Total days each parent can take across all children, per year.';
const LIMIT_MESSAGE = 'Enter a whole number from 0 to 366.';
const NAME_REQUIRED = 'Enter a name.';
const SAVE_FAILED = "Couldn't save. Check your connection and try again.";
const DISCLAIMER =
  "These numbers are yours to set. CareShift doesn't give legal advice about how many days you're entitled to.";
const INSTALL_ANDROID_BODY = 'Add CareShift to your home screen for quick access.';
const INSTALL_IOS_BODY = 'Tap Share, then "Add to Home Screen" to install CareShift.';
const INSTALL_DONE_BODY = 'CareShift is installed on this device.';
const YEAR_SUMMARY_BODY = "Get a printable summary of a year's sick days for the Krankenkasse.";

/**
 * The "Yearly limits" section (CONF-01, CONF-02, CONF-03, CONF-04, D-14). Its
 * own year switcher is independent local state — selecting a year here never
 * affects the Overview's own selection (03-UI-SPEC). Prefills from the
 * D-16 lazy-inheritance resolution and writes only on an explicit save.
 */
function YearlyLimitsSection() {
  const currentYear = todayYmd().slice(0, 4);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const entries = useEntries();
  const yearConfigs = useYearConfigs();
  const { upsert } = useYearConfigMutations();

  // The offline mutation gate (PWA-03) — this section owns its own gate line,
  // matching how it already owns its own error/success copy. The year
  // switcher is local state, never gated.
  const online = useOnlineStatus();

  const [perChildLimit, setPerChildLimit] = useState('');
  const [perParentCap, setPerParentCap] = useState('');
  const [perChildLimitError, setPerChildLimitError] = useState<string | null>(null);
  const [perParentCapError, setPerParentCapError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // The year the success banner should name — captured from the mutation's
  // own variables at submit time, not read live from `selectedYear` (WR-01).
  // If the user switches years while a save is still in flight, the banner
  // must keep naming the year that was actually written, not wherever the
  // switcher has since moved to.
  const [savedYear, setSavedYear] = useState<string | null>(null);

  // Tracks the year the two inputs currently reflect, so a config query
  // settling or re-rendering never clobbers an in-progress edit for the
  // year the user is actually looking at — only a genuine year change (or
  // the very first load) triggers a re-prefill.
  const prefilledYearRef = useRef<string | null>(null);

  const configList = yearConfigs.data ?? [];
  const entryList = entries.data ?? [];
  const availableYears = overviewYearOptions(entryList, configList, currentYear);
  const resolved = resolveYearConfig(configList, Number(selectedYear));

  useEffect(() => {
    if (yearConfigs.isPending) return;
    if (prefilledYearRef.current === selectedYear) return;
    setPerChildLimit(resolved ? String(resolved.perChildLimit) : '');
    setPerParentCap(resolved ? String(resolved.perParentCap) : '');
    prefilledYearRef.current = selectedYear;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resolved is recomputed every render; the ref guard above is the real gate.
  }, [selectedYear, yearConfigs.isPending]);

  function handleYearChange(year: string) {
    setSelectedYear(year);
    upsert.reset();
    setSaved(false);
    setPerChildLimitError(null);
    setPerParentCapError(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (upsert.isPending) return;

    const parsed = yearConfigInput.safeParse({
      perChildLimit: perChildLimit.trim() === '' ? undefined : Number(perChildLimit),
      perParentCap: perParentCap.trim() === '' ? undefined : Number(perParentCap),
    });

    if (!parsed.success) {
      let nextChildError: string | null = null;
      let nextCapError: string | null = null;
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === 'perChildLimit') nextChildError = LIMIT_MESSAGE;
        if (issue.path[0] === 'perParentCap') nextCapError = LIMIT_MESSAGE;
      }
      setPerChildLimitError(nextChildError);
      setPerParentCapError(nextCapError);
      return;
    }

    setPerChildLimitError(null);
    setPerParentCapError(null);
    setSaved(false);
    const yearAtSubmit = selectedYear;
    upsert.mutate(
      { year: Number(yearAtSubmit), input: parsed.data },
      {
        onSuccess: () => {
          setSaved(true);
          setSavedYear(yearAtSubmit);
        },
      },
    );
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>Yearly limits</h2>
      <YearSwitcher year={selectedYear} availableYears={availableYears} onChange={handleYearChange} />

      {yearConfigs.isPending ? null : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <Input
            label="Per-child limit"
            name="perChildLimit"
            type="number"
            inputMode="numeric"
            min={LIMIT_MIN}
            max={LIMIT_MAX}
            helper={LIMIT_HELPER}
            value={perChildLimit}
            disabled={upsert.isPending}
            error={perChildLimitError ?? undefined}
            onChange={(event) => {
              setPerChildLimit(event.target.value);
              setSaved(false);
            }}
          />
          <Input
            label="Overall cap"
            name="perParentCap"
            type="number"
            inputMode="numeric"
            min={LIMIT_MIN}
            max={LIMIT_MAX}
            helper={CAP_HELPER}
            value={perParentCap}
            disabled={upsert.isPending}
            error={perParentCapError ?? undefined}
            onChange={(event) => {
              setPerParentCap(event.target.value);
              setSaved(false);
            }}
          />

          <p className={styles.disclaimer}>{DISCLAIMER}</p>

          {resolved?.isInherited ? (
            <p className={styles.inheritedNote}>
              {`These are ${resolved.sourceYear}'s numbers, carried forward. Save to set ${selectedYear}'s limits.`}
            </p>
          ) : null}

          {!online ? (
            <p className={styles.disclaimer}>{OFFLINE_GATE_COPY}</p>
          ) : upsert.isError ? (
            <p className={styles.saveError}>{SAVE_FAILED}</p>
          ) : null}
          {saved ? (
            <p className={styles.saveSuccess}>{`Limits saved for ${savedYear}.`}</p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            fullWidth
            disabled={!online}
            inFlight={upsert.isPending}
            inFlightLabel="Saving…"
          >
            Save limits
          </Button>
        </form>
      )}
    </section>
  );
}

/**
 * The "Parent names" section (D-17). Two fixed rows, no add/remove. Each
 * `renameParent` call gets its own mutation object so a partial failure (one
 * name saves, one doesn't) is tracked and reported per field.
 */
function ParentNamesSection() {
  const parentsQuery = useParents();
  const firstMutation = useParentMutations().rename;
  const secondMutation = useParentMutations().rename;

  // The offline mutation gate (PWA-03) — this section owns its own gate line,
  // independent of YearlyLimitsSection's.
  const online = useOnlineStatus();

  const parents = parentsQuery.data ?? [];
  const first = parents[0];
  const second = parents[1];

  const [firstName, setFirstName] = useState('');
  const [secondName, setSecondName] = useState('');
  const [firstError, setFirstError] = useState<string | null>(null);
  const [secondError, setSecondError] = useState<string | null>(null);
  const [firstSaveFailed, setFirstSaveFailed] = useState(false);
  const [secondSaveFailed, setSecondSaveFailed] = useState(false);
  const [saved, setSaved] = useState(false);

  const prefilledRef = useRef(false);

  useEffect(() => {
    if (parentsQuery.isPending || prefilledRef.current) return;
    setFirstName(first?.displayName ?? '');
    setSecondName(second?.displayName ?? '');
    prefilledRef.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- prefilledRef is the real gate; this runs exactly once, on first settle.
  }, [parentsQuery.isPending]);

  const submitting = firstMutation.isPending || secondMutation.isPending;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || !first || !second) return;

    const firstParsed = parentNameInput.safeParse(firstName);
    const secondParsed = parentNameInput.safeParse(secondName);

    const nextFirstError = firstParsed.success ? null : NAME_REQUIRED;
    const nextSecondError = secondParsed.success ? null : NAME_REQUIRED;
    setFirstError(nextFirstError);
    setSecondError(nextSecondError);
    if (nextFirstError || nextSecondError) return;
    if (!firstParsed.success || !secondParsed.success) return;

    setSaved(false);
    setFirstSaveFailed(false);
    setSecondSaveFailed(false);

    const [firstResult, secondResult] = await Promise.allSettled([
      firstMutation.mutateAsync({ parentId: first.id, displayName: firstParsed.data }),
      secondMutation.mutateAsync({ parentId: second.id, displayName: secondParsed.data }),
    ]);

    let anyFailed = false;
    if (firstResult.status === 'rejected') {
      setFirstName(first.displayName);
      setFirstSaveFailed(true);
      anyFailed = true;
    }
    if (secondResult.status === 'rejected') {
      setSecondName(second.displayName);
      setSecondSaveFailed(true);
      anyFailed = true;
    }
    if (!anyFailed) setSaved(true);
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>Parent names</h2>

      {parentsQuery.isPending ? null : (
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <Input
            label="First parent"
            name="firstParent"
            value={firstName}
            disabled={submitting}
            error={firstError ?? (firstSaveFailed ? SAVE_FAILED : undefined)}
            onChange={(event) => {
              setFirstName(event.target.value);
              setSaved(false);
              setFirstSaveFailed(false);
            }}
          />
          <Input
            label="Second parent"
            name="secondParent"
            value={secondName}
            disabled={submitting}
            error={secondError ?? (secondSaveFailed ? SAVE_FAILED : undefined)}
            onChange={(event) => {
              setSecondName(event.target.value);
              setSaved(false);
              setSecondSaveFailed(false);
            }}
          />

          {!online ? (
            <p className={styles.disclaimer}>{OFFLINE_GATE_COPY}</p>
          ) : saved ? (
            <p className={styles.saveSuccess}>Names updated.</p>
          ) : null}

          <Button
            type="submit"
            variant="primary"
            fullWidth
            disabled={!online}
            inFlight={submitting}
            inFlightLabel="Saving…"
          >
            Save names
          </Button>
        </form>
      )}
    </section>
  );
}

/**
 * The "Install app" section (D-08). The permanent way back after the
 * top-of-app InstallPrompt banner is dismissed — this section exists
 * unconditionally, independent of any dismissal flag, so "install later" is
 * never gone forever. Computes the same three variants InstallPrompt does,
 * minus the dismissal check.
 */
function InstallAppSection() {
  const installAvailable = useSyncExternalStore(
    subscribeInstallAvailability,
    canInstall,
    () => false,
  );
  const ios = isIosSafari();
  const standalone = isStandalone();

  let body = INSTALL_ANDROID_BODY;
  let showButton = false;
  if (standalone) {
    body = INSTALL_DONE_BODY;
  } else if (ios) {
    body = INSTALL_IOS_BODY;
  } else if (installAvailable) {
    body = INSTALL_ANDROID_BODY;
    showButton = true;
  }

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>Install app</h2>
      <p className={styles.disclaimer}>{body}</p>
      {showButton ? (
        <Button variant="primary" onClick={() => promptInstall()}>
          Install app
        </Button>
      ) : null}
    </section>
  );
}

/**
 * The "Year summary" section (EXP-01). The way in to the /summary print/share
 * export screen. Its own year switcher is independent local state, defaulting
 * to the current year — never shared with YearlyLimitsSection's selection
 * (04-UI-SPEC). Because the current year is always in `availableYears` by
 * construction (overviewYearOptions' union rule), the section renders
 * immediately with a valid selection before any query settles — no loading
 * gate, unlike YearlyLimitsSection's form.
 */
function YearSummarySection() {
  const navigate = useNavigate();
  const currentYear = todayYmd().slice(0, 4);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const entries = useEntries();
  const yearConfigs = useYearConfigs();

  const availableYears = overviewYearOptions(entries.data ?? [], yearConfigs.data ?? [], currentYear);

  return (
    <section className={styles.section}>
      <h2 className={styles.sectionHeading}>Year summary</h2>
      <p className={styles.disclaimer}>{YEAR_SUMMARY_BODY}</p>
      <YearSwitcher year={selectedYear} availableYears={availableYears} onChange={setSelectedYear} />
      <Button
        variant="primary"
        fullWidth
        onClick={() => navigate(`/summary?year=${selectedYear}`)}
      >
        View summary
      </Button>
    </section>
  );
}

/**
 * Settings — Yearly limits, Parent names, then the sign-out control (D-14,
 * D-17). Sign-out clears only this device's local token and makes no server
 * call (D-09); the dialog body says so, at the moment of the action.
 */
export function Settings() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [confirmOpen, setConfirmOpen] = useState(false);

  function handleSignOut() {
    logout();
    queryClient.setQueryData(sessionQueryKey, null);
    setConfirmOpen(false);
    navigate('/login', { replace: true });
  }

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>Settings</h1>

      <YearlyLimitsSection />
      <ParentNamesSection />
      <InstallAppSection />
      <YearSummarySection />

      <Button
        className={styles.signOut}
        variant="secondary"
        fullWidth
        onClick={() => setConfirmOpen(true)}
      >
        Sign out
      </Button>

      <Dialog
        open={confirmOpen}
        title="Sign out on this device?"
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
        onConfirm={handleSignOut}
        onCancel={() => setConfirmOpen(false)}
      >
        The other parent's phone stays signed in.
      </Dialog>
    </main>
  );
}
