import { Link, NavLink, useNavigate } from 'react-router-dom';
import { ROLE_LABELS } from '../format.js';
import { useSession } from '../session.js';

export function Header() {
  const { user, logout } = useSession();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="app-header">
      <Link to={user ? '/incidents' : '/status'} className="app-name">
        Incident Manager
      </Link>
      <nav aria-label="Main">
        {user && <NavLink to="/incidents">Incidents</NavLink>}
        <NavLink to="/status">Status</NavLink>
      </nav>
      <div className="who">
        {user ? (
          <>
            <span>
              {user.name} · {ROLE_LABELS[user.role]}
            </span>
            <button type="button" className="secondary" onClick={handleLogout}>
              Log out / switch role
            </button>
          </>
        ) : (
          <Link to="/login">Log in</Link>
        )}
      </div>
    </header>
  );
}
