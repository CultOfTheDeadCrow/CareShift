// The single source of connectivity truth for the whole app (D-01/D-03/
// PWA-03). Extends the browser's own online/offline events into a reusable
// hook — no other module may probe the browser's connectivity signal
// directly (the pre-existing caught-error classifier in src/routes/Login.tsx
// is the one documented exception; it classifies a failed request, not
// ambient connectivity, and predates this hook).
import { useEffect, useState } from 'react';

export function useOnlineStatus(): boolean {
  const [online, setOnline] = useState(
    typeof navigator === 'undefined' ? true : navigator.onLine,
  );

  useEffect(() => {
    const goOnline = () => setOnline(true);
    const goOffline = () => setOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, []);

  return online;
}
