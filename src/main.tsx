import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';

// Side-effect import: registers the beforeinstallprompt listener before any
// component mounts. The event fires once, early — a component effect
// registered later would miss it (RESEARCH Pitfall 2). Keep this import even
// though nothing here references its exports; do not let a lint autofix
// remove it as unused.
import './platform/installPrompt';
import App from './App.tsx';
import { queryClient } from './lib/queryClient';
import { persistOptions } from './lib/queryPersister';
import './styles/tokens.css';
import './styles/global.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
      <App />
    </PersistQueryClientProvider>
  </StrictMode>,
);
