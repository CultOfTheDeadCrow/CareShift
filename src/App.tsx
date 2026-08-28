import { useState } from 'react';

import { getSession, login } from './api/auth';

// Deliberately unstyled auth gate — plan 01-02 replaces this markup with the
// UI-SPEC Login screen against these same login()/getSession() functions.
// The gate logic itself (session probe -> login form -> authenticated view)
// is the keepable part.
function App() {
  const [session, setSession] = useState(() => getSession());
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (session) {
    return (
      <main>
        <p>Signed in as {session.email}</p>
      </main>
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await login(email, password);
      setSession(getSession());
    } catch {
      setError('Sign in failed. Check your email and password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main>
      <form onSubmit={handleSubmit}>
        <label>
          Email
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </label>
        <label>
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </label>
        {error && <p role="alert">{error}</p>}
        <button type="submit" disabled={submitting}>
          {submitting ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
    </main>
  );
}

export default App;
