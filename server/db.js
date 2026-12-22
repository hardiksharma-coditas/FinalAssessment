import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { seed } from './seed.js';

const SCHEMA_PATH = fileURLToPath(new URL('./schema.sql', import.meta.url));
const MEMORY = ':memory:';

/**
 * Opens (or creates) the SQLite database, applies the schema and seeds it
 * when the services table is empty, so user data survives restarts.
 */
export function openDb(dbPath, { now = () => new Date() } = {}) {
  if (dbPath !== MEMORY) {
    fs.mkdirSync(path.dirname(path.resolve(dbPath)), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  if (dbPath !== MEMORY) {
    db.pragma('journal_mode = WAL');
  }

  db.exec(fs.readFileSync(SCHEMA_PATH, 'utf8'));

  const { count } = db.prepare('SELECT COUNT(*) AS count FROM services').get();
  if (count === 0) {
    seed(db, now);
  }

  return db;
}
