import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import { logout } from '../api/auth';
import { Button } from '../components/Button';
import { Dialog } from '../components/Dialog';
import { sessionQueryKey } from '../hooks/useSession';
import placeholder from './Placeholder.module.css';
import styles from './Settings.module.css';

/**
 * Phase 1 placeholder plus the sign-out control — the only live control on the
 * screen this phase. Sign-out clears only this device's local token and makes
 * no server call (D-09); the dialog body says so, at the moment of the action.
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
    <main className={placeholder.screen}>
      <h1 className={placeholder.title}>Settings</h1>
      <p className={placeholder.body}>
        Day limits and other settings arrive with the quota feature in a later
        update.
      </p>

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
