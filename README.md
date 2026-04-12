# Paperliquid

Paperliquid is a local-first crypto paper trading app inspired by the Hyperliquid experience.

This repository is now organized as a small monorepo so the frontend and backend can be developed, built, and deployed independently while still working together locally out of the box.

## Monorepo Structure

```text
crypto-trading-mod/
├── apps/
│   ├── frontend/
│   │   ├── public/
│   │   ├── src/
│   │   ├── index.html
│   │   ├── package.json
│   │   ├── tsconfig.app.json
│   │   ├── tsconfig.json
│   │   ├── tsconfig.node.json
│   │   └── vite.config.ts
│   └── backend/
│       ├── src/
│       │   ├── config/
│       │   ├── controllers/
│       │   ├── middleware/
│       │   ├── routes/
│       │   ├── services/
│       │   ├── db.ts
│       │   ├── server.ts
│       │   └── types.ts
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   └── shared/
├── data/
├── dist/
├── package.json
└── tsconfig.json
```

## Local-Only Data Model

Trading data remains local only.

- The SQLite database is stored in the repo-root `data/` directory by default
- The `data/` folder is ignored by git
- Deleting the project folder deletes the local paper-trading data
- The backend also supports `PAPER_DATA_DIR` if you ever want to override the storage path in production

Default local files:

- `data/paper-trading.db`
- `data/paper-trading.db-wal`
- `data/paper-trading.db-shm`

## Workspace Commands

Install dependencies from the repo root:

```bash
npm install
```

Start both apps locally:

```bash
npm run dev
```

Run the frontend only:

```bash
npm run dev:frontend
```

Run the backend only:

```bash
npm run dev:backend
```

Build both apps:

```bash
npm run build
```

Type-check both apps:

```bash
npm run check
```

Lint the monorepo:

```bash
npm run lint
```

Preview production mode locally:

```bash
npm run preview
```

## Environment Variables

### Frontend

Create `apps/frontend/.env.local` if needed:

```bash
VITE_API_URL=
VITE_DEV_API_PROXY_TARGET=http://localhost:8787
```

- Leave `VITE_API_URL` empty for local dev and the Vite proxy will route `/api` to the backend
- Set `VITE_API_URL=https://your-backend-host.com` when deploying the frontend separately

### Backend

Create `apps/backend/.env.local` or set platform env vars:

```bash
PORT=8787
PAPER_DATA_DIR=./data
CLIENT_DIST_DIR=./dist/client
```

- `PORT` controls the Express server port
- `PAPER_DATA_DIR` overrides where local paper-trading data is stored
- `CLIENT_DIST_DIR` overrides the static client directory used by `npm run preview`

## Deployment Split

### Frontend

- Static hosting on Netlify or Vercel
- Build from `apps/frontend`
- Set `VITE_API_URL` to the deployed backend URL

### Backend

- Deploy as a normal Node server on Render, Railway, Fly.io, or AWS
- Start from `apps/backend`
- Set `PORT` from the platform
- Optionally set `PAPER_DATA_DIR` if you want a custom writable storage path

### Database

- This project currently stores paper-trading state in local SQLite for local-first usage
- If you later move real shared persistence to Supabase, `packages/shared/` is ready for extracted shared contracts/types

## Useful Links

- [Hyperliquid Docs](https://hyperliquid.gitbook.io/hyperliquid-docs)
- [Hyperliquid Info Endpoint](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint)
- [Hyperliquid WebSocket Subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions)
- [Hyperliquid Margining](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/margining)
- [Hyperliquid Liquidations](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/liquidations)
