import { createApp } from './app.js';
import { DEFAULT_DB_PATH, DEFAULT_PORT } from './constants.js';
import { openDb } from './db.js';

const PORT = Number(process.env.PORT) || DEFAULT_PORT;
const DB_PATH = process.env.DB_PATH || DEFAULT_DB_PATH;

const db = openDb(DB_PATH);
const app = createApp({ db });

app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT} (database: ${DB_PATH})`);
});
