import { createApp } from '../../server/app.js';
import { openDb } from '../../server/db.js';

export const FIXED_TIME = new Date('2026-12-22T10:00:00.000Z');

/** A clock tests can move forward: `clock.advance(ms)`. */
export function makeClock(start = FIXED_TIME) {
  let current = start.getTime();
  const now = () => new Date(current);
  now.advance = (ms) => {
    current += ms;
  };
  return now;
}

/** Fresh seeded in-memory DB + app sharing one fake clock. */
export function makeTestApp() {
  const now = makeClock();
  const db = openDb(':memory:', { now });
  const app = createApp({ db, now });
  return { app, db, now };
}
