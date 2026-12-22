# Incident Manager

A small web app for declaring, coordinating, communicating and reviewing incidents.
Express API + SQLite on the server, React (Vite) in the browser.

Project docs (requirements, plan, specs, tasks) live in [docs/](docs/) and [tasks.md](tasks.md).

## Prerequisites
- Node.js 20 LTS or 22 LTS (newer versions also work) and npm.

## Setup
```bash
npm install
```
Optional: copy `.env.example` to `.env` to change the defaults. Variables are read from the environment:

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `3001` | Port the API listens on |
| `DB_PATH` | `data/incidents.db` | SQLite database file (folder created automatically) |

## Run
```bash
npm run dev
```
Starts the API on http://localhost:3001 and the UI on http://localhost:5173 (the UI proxies `/api` to the API).
Open http://localhost:5173.

On first start the database file is created and filled with demo data: 6 services, 4 team members
(Priya Shah – IC, Marco Rossi and Lena Kim – Responders, Sam Patel – Comms) and 2 demo incidents.
Data you create is kept across restarts.

### Reset data
Stop the server and delete the database file (and its `-wal` / `-shm` companions if present):
```bash
rm data/incidents.db*
```
The next start re-creates it with the demo data.

## Test
```bash
npm test
```
Runs server tests (Vitest + Supertest, Node environment) and client tests (Vitest + jsdom).

## Lint / format
```bash
npm run lint
npm run format
```

## Project layout
| Path | Contents |
|---|---|
| `server/` | Express API (`app.js` builds the app, `index.js` starts it) |
| `client/` | React SPA (Vite root) |
| `tests/server`, `tests/client` | Vitest suites |
