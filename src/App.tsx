import {
  createBrowserRouter,
  Navigate,
  Outlet,
  RouterProvider,
} from 'react-router-dom';

import { BottomNav } from './components/BottomNav';
import { OfflineBanner } from './components/OfflineBanner';
import { SplashScreen } from './components/SplashScreen';
import { useSession } from './hooks/useSession';
import { Children } from './routes/Children';
import { History } from './routes/History';
import { Log } from './routes/Log';
import { Login } from './routes/Login';
import { Overview } from './routes/Overview';
import { Settings } from './routes/Settings';
import styles from './App.module.css';

/**
 * The auth gate. While the session probe is pending, render only the splash —
 * no protected screen renders before the query resolves. A null session
 * redirects to the login route; a live session renders the authenticated
 * shell with the bottom nav fixed at the bottom.
 */
function RequireSession() {
  const { data: session, isPending } = useSession();

  if (isPending) return <SplashScreen />;
  if (!session) return <Navigate to="/login" replace />;

  return (
    <div className={styles.shell}>
      <OfflineBanner />
      <div className={styles.content}>
        <Outlet />
      </div>
      <BottomNav />
    </div>
  );
}

const router = createBrowserRouter([
  { path: '/login', element: <Login /> },
  {
    element: <RequireSession />,
    children: [
      { path: '/', element: <Overview /> },
      { path: '/log', element: <Log /> },
      { path: '/history', element: <History /> },
      { path: '/children', element: <Children /> },
      { path: '/settings', element: <Settings /> },
    ],
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
