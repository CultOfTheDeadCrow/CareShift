import { useId, useState } from 'react';
import type { FormEvent } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { login } from '../api/auth';
import { Button } from '../components/Button';
import { ErrorCard } from '../components/ErrorCard';
import { Input } from '../components/Input';
import { Eye, EyeOff } from '../components/icons';
import { sessionQueryKey } from '../hooks/useSession';
import styles from './Login.module.css';

/**
 * UI-SPEC copy contract. One message covers a wrong email and a wrong password
 * alike — the endpoint must not confirm which half was right (T-01-09). Only
 * the two operational cases (offline, rate-limited) are distinguished, and
 * neither reveals whether an address is the household account.
 */
const MESSAGES = {
  wrong: "That email and password don't match. Check them and try again.",
  offline: 'You appear to be offline. Connect to the internet to sign in.',
  rateLimited: 'Too many attempts. Wait a few minutes, then try again.',
} as const;

type ErrorKind = keyof typeof MESSAGES;

/**
 * Classify a rejected sign-in by transport status only. The caught error
 * object, its message and the submitted values are never read into the DOM or
 * a console statement — the password is in that request body and it is the one
 * credential two people share (T-01-08).
 */
function classifyError(err: unknown): ErrorKind {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'offline';
  }
  const status =
    err && typeof err === 'object' && 'status' in err
      ? (err as { status?: number }).status
      : undefined;
  if (status === 429) return 'rateLimited';
  if (status === undefined || status === 0) return 'offline';
  return 'wrong';
}

export function Login() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorKind, setErrorKind] = useState<ErrorKind | null>(null);
  const [showResetHelp, setShowResetHelp] = useState(false);

  const resetHelpId = useId();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorKind(null);
    try {
      await login(email, password);
      // `refetchType: 'all'` is load-bearing, not a default spelled out. While
      // this form is on screen the session query has NO observers — `/login` is
      // a sibling of the `RequireSession` layout route, and that gate is the
      // only `useSession()` consumer — so the query is INACTIVE. TanStack v5
      // defaults an invalidation's refetch to `type: 'active'`, which would
      // match nothing here: the probe would be skipped, this `await` would
      // resolve instantly, and `navigate('/')` would hand the gate the stale
      // `null` cached by the cold `/` -> `/login` bounce or by a sign-out. The
      // gate reads that null on its first render (`isPending` is false as soon
      // as any value is cached) and bounces straight back, remounting this form
      // with its fields reset and nothing thrown — the "login takes two
      // submits" bug. `'all'` includes inactive queries, so `getSession()`
      // actually runs and lands in the cache before we navigate.
      await queryClient.invalidateQueries({
        queryKey: sessionQueryKey,
        refetchType: 'all',
      });
      navigate('/', { replace: true });
    } catch (err) {
      setErrorKind(classifyError(err));
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className={styles.screen}>
      <h1 className={styles.title}>Sign in</h1>

      {errorKind ? <ErrorCard>{MESSAGES[errorKind]}</ErrorCard> : null}

      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <Input
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          inputMode="email"
          required
          value={email}
          disabled={submitting}
          onChange={(event) => setEmail(event.target.value)}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          name="password"
          autoComplete="current-password"
          required
          value={password}
          disabled={submitting}
          onChange={(event) => setPassword(event.target.value)}
          trailing={
            <button
              type="button"
              className={styles.toggle}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              disabled={submitting}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>
          }
        />

        <Button
          type="submit"
          variant="primary"
          fullWidth
          inFlight={submitting}
          inFlightLabel="Signing in…"
        >
          Sign in
        </Button>
      </form>

      <div className={styles.reset}>
        <button
          type="button"
          className={styles.link}
          aria-expanded={showResetHelp}
          aria-controls={resetHelpId}
          onClick={() => setShowResetHelp((v) => !v)}
        >
          Forgot password?
        </button>
        {showResetHelp ? (
          <p id={resetHelpId} className={styles.resetHelp}>
            There is no self-service reset. The household's VPS owner resets a
            lost password directly in the PocketBase Admin UI, then shares the
            new password with the other parent. See{' '}
            <code>docs/pocketbase-runbook.md</code> for the steps.
          </p>
        ) : null}
      </div>
    </main>
  );
}
