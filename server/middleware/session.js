import { UnauthorizedError } from './errors.js';

const USER_ID_PATTERN = /^[1-9]\d*$/;

/** Resolves `X-User-Id` to `req.user` (or null). Never rejects; see `requireUser`. */
export function loadUser(db) {
  const findUser = db.prepare('SELECT id, name, role FROM users WHERE id = ?');

  return (req, res, next) => {
    const header = req.get('X-User-Id');
    req.user =
      header && USER_ID_PATTERN.test(header) ? (findUser.get(Number(header)) ?? null) : null;
    next();
  };
}

/** Route guard: 401 unless `loadUser` found a known user. */
export function requireUser(req, res, next) {
  if (!req.user) return next(new UnauthorizedError());
  return next();
}
