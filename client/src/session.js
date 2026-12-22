import { createContext, useContext } from 'react';

// The stored guest user is the session (SPEC-002); there is no server-side session.
const STORAGE_KEY = 'incident-manager.user';

export function getStoredUser() {
  try {
    const user = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return user && typeof user.id === 'number' ? user : null;
  } catch {
    return null;
  }
}

export function storeUser(user) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(user));
}

export function clearStoredUser() {
  localStorage.removeItem(STORAGE_KEY);
}

/** `{ user, login(user), logout() }`, provided by App. */
export const SessionContext = createContext({ user: null, login: () => {}, logout: () => {} });

export const useSession = () => useContext(SessionContext);
