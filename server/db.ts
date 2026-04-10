import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'

const dataDir = path.join(process.cwd(), 'data')

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

export const db = new Database(path.join(dataDir, 'paper-trading.db'))

db.pragma('journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS wallets (
    address TEXT PRIMARY KEY,
    cash_balance REAL NOT NULL,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS positions (
    wallet_address TEXT NOT NULL,
    coin TEXT NOT NULL,
    size REAL NOT NULL,
    entry_price REAL NOT NULL,
    margin_used REAL NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (wallet_address, coin)
  );

  CREATE TABLE IF NOT EXISTS fills (
    id TEXT PRIMARY KEY,
    wallet_address TEXT NOT NULL,
    coin TEXT NOT NULL,
    side TEXT NOT NULL,
    size REAL NOT NULL,
    price REAL NOT NULL,
    notional REAL NOT NULL,
    leverage REAL NOT NULL,
    realized_pnl REAL NOT NULL,
    fee REAL NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS equity_snapshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    wallet_address TEXT NOT NULL,
    equity REAL NOT NULL,
    created_at INTEGER NOT NULL
  );
`)
