import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router-dom';
import { setUnauthorizedHandler } from './api.js';
import { Header } from './components/Header.jsx';
import { RequireUser } from './components/RequireUser.jsx';
import { DeclareIncidentPage } from './pages/DeclareIncidentPage.jsx';
import { IncidentListPage } from './pages/IncidentListPage.jsx';
import { IncidentPage } from './pages/IncidentPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { PostmortemPage } from './pages/PostmortemPage.jsx';
import { StatusOverviewPage, StatusPage } from './pages/StatusPages.jsx';
import { clearStoredUser, getStoredUser, SessionContext, storeUser } from './session.js';

function Layout() {
  return (
    <>
      <Header />
      <main>
        <Outlet />
      </main>
    </>
  );
}

function NotFoundPage() {
  return (
    <section>
      <h1>Page not found</h1>
      <Link to="/incidents">Go to incidents</Link>
    </section>
  );
}

/** Opt in to React Router v7 behaviour now (silences its upgrade warnings). */
export const ROUTER_FUTURE = { v7_startTransition: true, v7_relativeSplatPath: true };

const signedIn = (page) => <RequireUser>{page}</RequireUser>;

/** Routes and session state. The router itself is provided by main.jsx (or a test). */
export default function App() {
  const [user, setUser] = useState(getStoredUser);
  const navigate = useNavigate();

  const session = useMemo(
    () => ({
      user,
      login: (newUser) => {
        storeUser(newUser);
        setUser(newUser);
      },
      logout: () => {
        clearStoredUser();
        setUser(null);
      },
    }),
    [user],
  );

  // A 401 means the stored user is unknown (e.g. the DB was reset): back to login.
  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      navigate('/login', { replace: true });
    });
    return () => setUnauthorizedHandler(() => {});
  }, [navigate]);

  return (
    <SessionContext.Provider value={session}>
      <Routes>
        <Route element={<Layout />}>
          <Route path="/" element={<Navigate to="/incidents" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/incidents" element={signedIn(<IncidentListPage />)} />
          <Route path="/incidents/new" element={signedIn(<DeclareIncidentPage />)} />
          <Route path="/incidents/:id" element={signedIn(<IncidentPage />)} />
          <Route path="/incidents/:id/postmortem" element={signedIn(<PostmortemPage />)} />
          <Route path="/status" element={<StatusOverviewPage />} />
          <Route path="/status/:id" element={<StatusPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </SessionContext.Provider>
  );
}
