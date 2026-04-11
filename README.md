# Paperliquid

Paperliquid is a local-first crypto paper trading app inspired by the Hyperliquid trading experience.

It uses real public market data from Hyperliquid for prices and charts, while keeping all paper-trading balances, positions, fills, and account history only on the user's own computer.

## What This Project Does

- Lets users connect an injected wallet from the browser
- Tracks paper-trading progress wallet-wise
- Supports perp-style practice trading
- Uses live market data for charting
- Supports cross margin and isolated margin
- Calculates PNL, margin usage, and liquidation price locally
- Stores all trading state in a local SQLite database

## Important Data Behavior

This app is designed so trading data is local only.

- Trade history is stored in the local `data/` folder
- The SQLite database is not tracked by git
- The `data/` folder is ignored by `.gitignore`
- If a user deletes the project folder from their computer, the local trading data is deleted too

Current local database files are created like this:

- `data/paper-trading.db`
- `data/paper-trading.db-wal`
- `data/paper-trading.db-shm`

These files stay on the local machine and are not part of the GitHub repository.

## Tech Stack

### Frontend

- React
- TypeScript
- Vite
- React Router
- TanStack Query
- Lightweight Charts

### Backend

- Node.js
- Express
- Zod

### Local Storage

- SQLite via `better-sqlite3`

### Market Data

- Hyperliquid public API
- Hyperliquid public WebSocket

## Project Structure

```text
server/
  db.ts
  hyperliquid.ts
  index.ts
  paperTrading.ts
  types.ts

src/
  components/
  hooks/
  lib/
  pages/
  App.tsx
  main.tsx
```

## How To Run The Project

### 1. Install dependencies

```bash
npm install
```

### 2. Start development mode

```bash
npm run dev
```

This starts:

- the frontend Vite app
- the backend API server

### 3. Open the app

Open the local URL shown by Vite in the terminal.

Usually it will be:

```text
http://localhost:5173
```

## How To Use The App

### Connect wallet

1. Open the app
2. Click `Connect Wallet`
3. Approve the connection in your wallet
4. After connecting, the button shows the short wallet address
5. Click the address button to:
   - copy address
   - disconnect

### Trade

1. Go to the `Trade` page
2. Pick an asset from the dropdown
3. Choose:
   - `Cross` or `Isolated`
   - `Buy / Long` or `Sell / Short`
   - amount input mode:
     - `USDC`
     - base asset like `BTC`
   - leverage
4. Submit the trade
5. The open position appears in the positions table below

### Portfolio

1. Go to the `Portfolio` page
2. View:
   - account value
   - open PNL
   - 14 day volume
   - fees paid
   - equity curve
   - trade history

### Reset account

Use the reset button to clear the local paper account state for the connected wallet and start again from the default paper balance.

## Available Scripts

### Development

```bash
npm run dev
```

### Type check

```bash
npm run check
```

### Lint

```bash
npm run lint
```

### Production build

```bash
npm run build
```

### Preview production mode

```bash
npm run preview
```

## Architecture Summary

### Frontend

The frontend:

- renders the trade and portfolio pages
- connects to the wallet
- fetches market and account data from the backend
- listens to live market updates

Main files:

- `src/App.tsx`
- `src/pages/TradePage.tsx`
- `src/pages/PortfolioPage.tsx`
- `src/components/TradePanel.tsx`

### Backend

The backend:

- exposes API routes
- fetches market data from Hyperliquid
- runs the paper-trading engine
- reads and writes local SQLite state

Main files:

- `server/index.ts`
- `server/hyperliquid.ts`
- `server/paperTrading.ts`
- `server/db.ts`

### Database

The app stores local state in SQLite.

It keeps:

- wallet balances
- positions
- fills
- equity snapshots

## Notes

- This is a paper trading app, not a live trading app
- Market data is real, but order execution is simulated locally
- Wallet connection is used for identity and local account separation, not for on-chain trading

## Useful Links

- Hyperliquid docs: [https://hyperliquid.gitbook.io/hyperliquid-docs](https://hyperliquid.gitbook.io/hyperliquid-docs)
- Hyperliquid API info endpoint: [https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/info-endpoint)
- Hyperliquid WebSocket subscriptions: [https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions](https://hyperliquid.gitbook.io/hyperliquid-docs/for-developers/api/websocket/subscriptions)
- Hyperliquid margining: [https://hyperliquid.gitbook.io/hyperliquid-docs/trading/margining](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/margining)
- Hyperliquid liquidations: [https://hyperliquid.gitbook.io/hyperliquid-docs/trading/liquidations](https://hyperliquid.gitbook.io/hyperliquid-docs/trading/liquidations)
