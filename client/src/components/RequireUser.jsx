import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../session.js';

/** Sends visitors without a stored user to /login, remembering where they were going. */
export function RequireUser({ children }) {
  const { user } = useSession();
  const location = useLocation();
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}
